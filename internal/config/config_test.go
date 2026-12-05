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
	if err := os.WriteFile(file, []byte("port: 9820\nhost: '::1'\nlog_level: warn\nworkers: 3\nmax_upload_mib: 10\n"), 0600); err != nil {
		t.Fatal(err)
	}
	s, err = Load(file)
	if err != nil || s.Address() != "[::1]:9820" || s.Workers != 3 || s.UploadBytes() != 10<<20 || s.LogLevel != "warn" {
		t.Fatalf("unexpected YAML overrides: %v", err)
	}
	t.Setenv("GODOCS_PORT", "9821")
	t.Setenv("GODOCS_LOG_LEVEL", "debug")
	s, err = Load(file)
	if err != nil || s.Port != 9821 || s.LogLevel != "debug" {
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

func TestOpenBrowserConfiguration(t *testing.T) {
	for _, item := range []struct {
		name, env, yaml string
		want            bool
	}{
		{"default", "", "{}", true},
		{"yaml", "", "open_browser: false", false},
		{"env-enables", "true", "open_browser: false", true},
		{"env-disables", "false", "open_browser: true", false},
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
