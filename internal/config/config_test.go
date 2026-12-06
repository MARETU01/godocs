package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDeploymentConfiguration(t *testing.T) {
	t.Chdir(t.TempDir())
	s, err := Load("config/config.yaml")
	if err != nil || s.Address() != "127.0.0.1:9816" || s.Workers != 2 {
		t.Fatalf("unexpected defaults: %v", err)
	}
	file := filepath.Join(t.TempDir(), "settings.yaml")
	if err := os.WriteFile(file, []byte(`
server:
  port: 9820
  host: "::1"
auth:
  trusted_proxies:
    - 192.0.2.1
    - 2001:db8::/64
logging:
  level: warn
tasks:
  workers: 3
storage:
  max_upload_mib: 10
`), 0600); err != nil {
		t.Fatal(err)
	}
	s, err = Load(file)
	if err != nil || s.Address() != "[::1]:9820" || s.Workers != 3 || s.UploadBytes() != 10<<20 || s.LogLevel != "warn" {
		t.Fatalf("unexpected YAML overrides: %v", err)
	}
	proxies, err := s.ProxyNetworks()
	if err != nil || len(proxies) != 2 || proxies[0].String() != "192.0.2.1/32" || proxies[1].String() != "2001:db8::/64" {
		t.Fatal("grouped trusted proxies did not load")
	}
	t.Setenv("GODOCS_PORT", "9821")
	t.Setenv("GODOCS_LOG_LEVEL", "debug")
	t.Setenv("GODOCS_TRUSTED_PROXIES", "")
	s, err = Load(file)
	if err != nil || s.Port != 9821 || s.LogLevel != "debug" || s.TrustedProxies != "" {
		t.Fatalf("unexpected environment overrides: %v", err)
	}
	for _, entry := range []struct{ env, value, field string }{
		{"PORT", "65536", "port"}, {"HOST", "http://localhost", "host"}, {"DATA_DIR", " ", "data_dir"},
		{"WORKERS", "0", "workers"}, {"MAX_UPLOAD_MIB", "300", "max_upload_mib"},
		{"PUBLIC_ORIGIN", "https://example.test:99999", "public_origin"}, {"TRUSTED_PROXIES", "0.0.0.0/0", "trusted_proxies"},
	} {
		t.Run(entry.env, func(t *testing.T) {
			t.Setenv("GODOCS_"+entry.env, entry.value)
			if _, err := Load(file); err == nil || !strings.Contains(err.Error(), entry.field) {
				t.Fatalf("expected error about %s, got %v", entry.field, err)
			}
		})
	}
}

func TestShippedConfigurationMatchesDefaults(t *testing.T) {
	file, err := filepath.Abs("../../config/config.yaml")
	if err != nil {
		t.Fatal(err)
	}
	t.Chdir(t.TempDir())
	defaults, err := Load("config/config.yaml")
	if err != nil {
		t.Fatal(err)
	}
	configured, err := Load(file)
	if err != nil {
		t.Fatal(err)
	}
	if configured != defaults {
		t.Fatal("the shipped YAML defaults differ from built-in defaults")
	}
}

func TestYAMLLayoutsResolveToSameSettings(t *testing.T) {
	const flat = `
host: "::1"
port: 9820
open_browser: false
public_origin: https://docs.example.test
tls_cert: certs/server.crt
tls_key: certs/server.key
http3: true
password: synthetic-password
trusted_proxies: 192.0.2.1,2001:db8::/64
data_dir: workspace
max_upload_mib: 32
keep_versions: 8
workers: 4
queue_size: 20
task_timeout_seconds: 60
result_hours: 12
log_level: warn
auto_engines: true
libreoffice: soffice
pandoc: pandoc
pdftotext: pdftotext
pdftoppm: pdftoppm
tesseract: tesseract
ocr_languages: eng+chi_sim
`
	const grouped = `
server:
  host: "::1"
  port: 9820
  open_browser: false
  public_origin: https://docs.example.test
  tls:
    cert_file: certs/server.crt
    key_file: certs/server.key
  http3:
    enabled: true
auth:
  password: synthetic-password
  trusted_proxies: [192.0.2.1, "2001:db8::/64"]
storage:
  data_dir: workspace
  max_upload_mib: 32
  keep_versions: 8
tasks:
  workers: 4
  queue_size: 20
  task_timeout_seconds: 60
  result_hours: 12
logging:
  level: warn
engines:
  auto_discover: true
  libreoffice: soffice
  pandoc: pandoc
  pdftotext: pdftotext
  pdftoppm: pdftoppm
  tesseract: tesseract
  ocr_languages: eng+chi_sim
`
	var legacy, current Settings
	if err := decodeYAML([]byte(flat), &legacy); err != nil {
		t.Fatal(err)
	}
	if err := legacy.validate(); err != nil {
		t.Fatal(err)
	}
	if err := decodeYAML([]byte(grouped), &current); err != nil {
		t.Fatal(err)
	}
	if current != legacy {
		t.Fatal("grouped and flat YAML resolve to different settings")
	}
}

func TestGroupedYAMLOverridesOnlySpecifiedSettings(t *testing.T) {
	s := Settings{Host: "127.0.0.1", Port: 9816, KeepVersions: 30}
	if err := decodeYAML([]byte(`
port: 9820
http3: true
password: synthetic-password
trusted_proxies: 192.0.2.1
workers: 4
server:
  port: 9821
  http3:
    enabled: false
auth:
  password: ""
  trusted_proxies: []
tasks:
  workers: 0
`), &s); err != nil {
		t.Fatal(err)
	}
	want := Settings{Host: "127.0.0.1", Port: 9821, KeepVersions: 30}
	if s != want {
		t.Fatal("grouped keys did not override matching legacy values")
	}
}

func TestInvalidYAMLConfiguration(t *testing.T) {
	for name, input := range map[string]string{
		"unknown top-level key": "unknown: true",
		"unknown nested key":    "server: {tls: {cert: server.crt}}",
		"duplicate nested key":  "server: {port: 9816, port: 9817}",
		"wrong type":            "tasks: {workers: [2]}",
		"scalar trusted proxy":  "auth: {trusted_proxies: 192.0.2.1}",
		"multiple proxy values": `auth: {trusted_proxies: ["192.0.2.1,192.0.2.2"]}`,
		"malformed":             "auth: {password: synthetic-password, trusted_proxies: [}",
	} {
		t.Run(name, func(t *testing.T) {
			s := Settings{Port: 9816}
			if err := decodeYAML([]byte(input), &s); err == nil || strings.Contains(err.Error(), "synthetic-password") {
				t.Fatal("expected an error without YAML values")
			}
		})
	}
}

func TestOpenBrowserConfiguration(t *testing.T) {
	for _, item := range []struct {
		name, env, yaml string
		want            bool
	}{
		{"default", "", "{}", true},
		{"yaml", "", "open_browser: false", false},
		{"grouped-yaml", "", "server: {open_browser: false}", false},
		{"env-enables", "true", "server: {open_browser: false}", true},
		{"env-disables", "false", "server: {open_browser: true}", false},
	} {
		t.Run(item.name, func(t *testing.T) {
			file := filepath.Join(t.TempDir(), "settings.yaml")
			if err := os.WriteFile(file, []byte(item.yaml+"\n"), 0600); err != nil {
				t.Fatal(err)
			}
			t.Setenv("GODOCS_OPEN_BROWSER", item.env)
			if item.env == "" {
				if err := os.Unsetenv("GODOCS_OPEN_BROWSER"); err != nil {
					t.Fatal(err)
				}
			}
			s, err := Load(file)
			if err != nil || s.OpenBrowser != item.want {
				t.Fatalf("open_browser = %t, want %t, error: %v", s.OpenBrowser, item.want, err)
			}
		})
	}
}
