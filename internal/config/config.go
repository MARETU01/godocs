package config

import (
	"errors"
	"fmt"
	"net"
	"net/netip"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/goccy/go-yaml"
)

type Settings struct {
	Host                   string `yaml:"host"`
	Port                   int    `yaml:"port"`
	DataDir                string `yaml:"data_dir"`
	LogLevel               string `yaml:"log_level"`
	MaxUploadMiB           int64  `yaml:"max_upload_mib"`
	Workers                int    `yaml:"workers"`
	QueueSize              int    `yaml:"queue_size"`
	TaskTimeoutSeconds     int    `yaml:"task_timeout_seconds"`
	ResultHours            int    `yaml:"result_hours"`
	KeepVersions           int    `yaml:"keep_versions"`
	Password               string `yaml:"password"`
	PublicOrigin           string `yaml:"public_origin"`
	TrustedProxies         string `yaml:"trusted_proxies"`
	TLSCert                string `yaml:"tls_cert"`
	TLSKey                 string `yaml:"tls_key"`
	HTTP3                  bool   `yaml:"http3"`
	OpenBrowser            bool   `yaml:"open_browser"`
	AutoEngines            bool   `yaml:"auto_engines"`
	LibreOffice            string `yaml:"libreoffice"`
	Pandoc                 string `yaml:"pandoc"`
	PDFToText              string `yaml:"pdftotext"`
	PDFToPPM               string `yaml:"pdftoppm"`
	Tesseract              string `yaml:"tesseract"`
	OCRLanguages           string `yaml:"ocr_languages"`
	OnlyOfficeURL          string `yaml:"onlyoffice_url"`
	OnlyOfficeInternalURL  string `yaml:"onlyoffice_internal_url"`
	OnlyOfficeCallbackBase string `yaml:"onlyoffice_callback_base"`
	OnlyOfficeSecret       string `yaml:"onlyoffice_secret"`
	OnlyOfficeSecretFile   string `yaml:"onlyoffice_secret_file"`
	OfficeManaged          bool   `yaml:"office_managed"`
	OfficeKeyPath          string `yaml:"office_key_path"`
	OfficeCallbackListen   string `yaml:"office_callback_listen"`
	OfficeTimeoutSeconds   int    `yaml:"office_timeout_seconds"`
}

type Status struct {
	Port               int    `json:"port"`
	LogLevel           string `json:"logLevel"`
	Workers            int    `json:"workers"`
	QueueSize          int    `json:"queueSize"`
	TaskTimeoutSeconds int    `json:"taskTimeoutSeconds"`
	KeepVersions       int    `json:"keepVersions"`
	Authentication     bool   `json:"authentication"`
}

func (s Settings) Status() Status {
	return Status{s.Port, s.LogLevel, s.Workers, s.QueueSize, s.TaskTimeoutSeconds, s.KeepVersions, s.Password != ""}
}

func Load(path string) (Settings, error) {
	s := Settings{Host: "127.0.0.1", Port: 9816, DataDir: "data", LogLevel: "info", MaxUploadMiB: 64, Workers: 2, QueueSize: 50, TaskTimeoutSeconds: 180, ResultHours: 48, KeepVersions: 30, OCRLanguages: "eng", OfficeTimeoutSeconds: 40}
	b, err := os.ReadFile(path)
	if err == nil {
		if err := yaml.UnmarshalWithOptions(b, &s, yaml.Strict()); err != nil {
			return s, errors.New("invalid YAML configuration")
		}
	} else if !errors.Is(err, os.ErrNotExist) || path != "config/config.yaml" {
		return s, err
	}
	err = nil
	for name, value := range map[string]*string{
		"HOST": &s.Host, "DATA_DIR": &s.DataDir, "LOG_LEVEL": &s.LogLevel, "PASSWORD": &s.Password, "PUBLIC_ORIGIN": &s.PublicOrigin,
		"TLS_CERT": &s.TLSCert, "TLS_KEY": &s.TLSKey, "LIBREOFFICE": &s.LibreOffice, "PANDOC": &s.Pandoc, "PDFTOTEXT": &s.PDFToText,
		"PDFTOPPM": &s.PDFToPPM, "TESSERACT": &s.Tesseract, "OCR_LANGUAGES": &s.OCRLanguages,
		"ONLYOFFICE_URL": &s.OnlyOfficeURL, "ONLYOFFICE_INTERNAL_URL": &s.OnlyOfficeInternalURL,
		"ONLYOFFICE_CALLBACK_BASE": &s.OnlyOfficeCallbackBase, "ONLYOFFICE_SECRET": &s.OnlyOfficeSecret,
		"ONLYOFFICE_SECRET_FILE": &s.OnlyOfficeSecretFile, "OFFICE_KEY_PATH": &s.OfficeKeyPath, "OFFICE_CALLBACK_LISTEN": &s.OfficeCallbackListen, "TRUSTED_PROXIES": &s.TrustedProxies,
	} {
		if env, ok := os.LookupEnv("GODOCS_" + name); ok {
			*value = env
		}
	}
	for name, value := range map[string]*int{"PORT": &s.Port, "WORKERS": &s.Workers, "QUEUE_SIZE": &s.QueueSize, "TASK_TIMEOUT_SECONDS": &s.TaskTimeoutSeconds, "RESULT_HOURS": &s.ResultHours, "KEEP_VERSIONS": &s.KeepVersions, "OFFICE_TIMEOUT_SECONDS": &s.OfficeTimeoutSeconds} {
		if env, ok := os.LookupEnv("GODOCS_" + name); ok {
			parsed, err := strconv.Atoi(env)
			if err != nil {
				return s, fmt.Errorf("invalid GODOCS_%s", name)
			}
			*value = parsed
		}
	}
	if env, ok := os.LookupEnv("GODOCS_MAX_UPLOAD_MIB"); ok {
		s.MaxUploadMiB, err = strconv.ParseInt(env, 10, 64)
		if err != nil {
			return s, errors.New("invalid GODOCS_MAX_UPLOAD_MIB")
		}
	}
	for name, value := range map[string]*bool{"HTTP3": &s.HTTP3, "OPEN_BROWSER": &s.OpenBrowser, "AUTO_ENGINES": &s.AutoEngines, "OFFICE_MANAGED": &s.OfficeManaged} {
		if env, ok := os.LookupEnv("GODOCS_" + name); ok {
			*value, err = strconv.ParseBool(env)
			if err != nil {
				return s, fmt.Errorf("invalid GODOCS_%s", name)
			}
		}
	}
	if s.AutoEngines {
		for tool, value := range map[string]*string{"soffice": &s.LibreOffice, "pandoc": &s.Pandoc, "pdftotext": &s.PDFToText, "pdftoppm": &s.PDFToPPM, "tesseract": &s.Tesseract} {
			if *value == "" {
				*value = tool
			}
		}
	}
	if err := s.validate(); err != nil {
		return s, err
	}
	if s.OnlyOfficeSecretFile != "" {
		s.OnlyOfficeSecret, err = ReadOfficeKey(s.OnlyOfficeSecretFile)
	}
	return s, err
}

func (s Settings) Address() string    { return net.JoinHostPort(s.Host, strconv.Itoa(s.Port)) }
func (s Settings) UploadBytes() int64 { return s.MaxUploadMiB << 20 }
func (s Settings) TaskTimeout() time.Duration {
	return time.Duration(s.TaskTimeoutSeconds) * time.Second
}
func (s Settings) ResultLifetime() time.Duration { return time.Duration(s.ResultHours) * time.Hour }

func Origin(raw string) (*url.URL, error) {
	u, err := url.Parse(raw)
	if err != nil || !validHost(u.Hostname()) || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || u.RawPath != "" || (u.Path != "" && u.Path != "/") || (u.Scheme != "http" && u.Scheme != "https") {
		return nil, errors.New("expected an HTTP(S) origin")
	}
	if u.Port() != "" && !validPort(u.Port()) || strings.HasSuffix(u.Host, ":") {
		return nil, errors.New("invalid origin port")
	}
	u.Path = ""
	return u, nil
}

func (s Settings) validate() error {
	if !validHost(s.Host) {
		return errors.New("invalid host")
	}
	if strings.TrimSpace(s.DataDir) == "" || strings.ContainsRune(s.DataDir, 0) {
		return errors.New("invalid data_dir")
	}
	for _, bound := range []struct {
		name             string
		value, low, high int64
	}{
		{"port", int64(s.Port), 1, 65535}, {"max_upload_mib", s.MaxUploadMiB, 1, 256}, {"workers", int64(s.Workers), 1, 8},
		{"queue_size", int64(s.QueueSize), 1, 200}, {"task_timeout_seconds", int64(s.TaskTimeoutSeconds), 5, 1800},
		{"result_hours", int64(s.ResultHours), 1, 720}, {"keep_versions", int64(s.KeepVersions), 2, 500},
		{"office_timeout_seconds", int64(s.OfficeTimeoutSeconds), 5, 180},
	} {
		if bound.value < bound.low || bound.value > bound.high {
			return fmt.Errorf("%s must be between %d and %d", bound.name, bound.low, bound.high)
		}
	}
	switch strings.ToLower(s.LogLevel) {
	case "debug", "info", "warn", "error":
	default:
		return errors.New("invalid log level")
	}
	if (s.TLSCert == "") != (s.TLSKey == "") {
		return errors.New("TLS requires a certificate and key")
	}
	if s.HTTP3 && s.TLSCert == "" {
		return errors.New("HTTP/3 requires TLS certificate and key")
	}
	if len(s.Password) > 512 {
		return errors.New("site password exceeds 512 bytes")
	}
	if _, err := s.ProxyNetworks(); err != nil {
		return err
	}
	for name, raw := range map[string]string{"public_origin": s.PublicOrigin, "onlyoffice_url": s.OnlyOfficeURL, "onlyoffice_internal_url": s.OnlyOfficeInternalURL, "onlyoffice_callback_base": s.OnlyOfficeCallbackBase} {
		if raw != "" {
			if _, err := Origin(raw); err != nil {
				return fmt.Errorf("invalid %s", name)
			}
		}
	}
	if s.OnlyOfficeSecret != "" && s.OnlyOfficeSecretFile != "" {
		return errors.New("use one ONLYOFFICE secret source")
	}
	if s.OfficeManaged {
		host, port, err := net.SplitHostPort(s.OfficeCallbackListen)
		if err != nil || host != "" && !validHost(host) || !validPort(port) {
			return errors.New("invalid office_callback_listen")
		}
		if s.OfficeKeyPath == "" || s.OnlyOfficeInternalURL == "" || s.OnlyOfficeCallbackBase == "" {
			return errors.New("managed ONLYOFFICE requires a key path, internal origin and callback origin")
		}
	} else if s.OnlyOfficeURL != "" || s.OnlyOfficeInternalURL != "" || s.OnlyOfficeCallbackBase != "" {
		if s.OnlyOfficeURL == "" || s.OnlyOfficeInternalURL == "" || s.OnlyOfficeCallbackBase == "" || (len(s.OnlyOfficeSecret) < 32 && s.OnlyOfficeSecretFile == "") {
			return errors.New("ONLYOFFICE requires all three origins and a secret of at least 32 bytes")
		}
	}
	return nil
}

func validPort(value string) bool {
	n, err := strconv.Atoi(value)
	return err == nil && n > 0 && n <= 65535 && strconv.Itoa(n) == value
}

func validHost(value string) bool {
	if _, err := netip.ParseAddr(value); err == nil {
		return true
	}
	value = strings.TrimSuffix(value, ".")
	if value == "" || len(value) > 253 {
		return false
	}
	for _, label := range strings.Split(value, ".") {
		if label == "" || len(label) > 63 || label[0] == '-' || label[len(label)-1] == '-' {
			return false
		}
		for _, c := range label {
			if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-') {
				return false
			}
		}
	}
	return true
}

func (s Settings) ProxyNetworks() ([]netip.Prefix, error) {
	var networks []netip.Prefix
	for _, value := range strings.FieldsFunc(s.TrustedProxies, func(c rune) bool { return c == ',' || c == ' ' }) {
		if ip, err := netip.ParseAddr(value); err == nil && ip.Zone() == "" {
			networks = append(networks, netip.PrefixFrom(ip.Unmap(), ip.Unmap().BitLen()))
			continue
		}
		prefix, err := netip.ParsePrefix(value)
		if err != nil || prefix.Bits() == 0 || prefix.Addr().Is4In6() {
			return nil, errors.New("invalid trusted_proxies address or CIDR")
		}
		networks = append(networks, prefix.Masked())
	}
	return networks, nil
}
