package config

import (
	"errors"
	"fmt"
	"net"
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
}

func Load(path string) (Settings, error) {
	s := Settings{Host: "127.0.0.1", Port: 9816, DataDir: "data", LogLevel: "info", MaxUploadMiB: 64, Workers: 2, QueueSize: 50, TaskTimeoutSeconds: 180, ResultHours: 48, KeepVersions: 30, OCRLanguages: "eng"}
	b, err := os.ReadFile(path)
	if err == nil {
		if err := yaml.UnmarshalWithOptions(b, &s, yaml.Strict()); err != nil {
			return s, errors.New("invalid YAML configuration")
		}
	} else if !errors.Is(err, os.ErrNotExist) || path != "config/config.yaml" {
		return s, err
	}
	for name, value := range map[string]*string{
		"HOST": &s.Host, "DATA_DIR": &s.DataDir, "LOG_LEVEL": &s.LogLevel, "PASSWORD": &s.Password, "PUBLIC_ORIGIN": &s.PublicOrigin,
		"TLS_CERT": &s.TLSCert, "TLS_KEY": &s.TLSKey, "LIBREOFFICE": &s.LibreOffice, "PANDOC": &s.Pandoc, "PDFTOTEXT": &s.PDFToText,
		"PDFTOPPM": &s.PDFToPPM, "TESSERACT": &s.Tesseract, "OCR_LANGUAGES": &s.OCRLanguages,
		"ONLYOFFICE_URL": &s.OnlyOfficeURL, "ONLYOFFICE_INTERNAL_URL": &s.OnlyOfficeInternalURL,
		"ONLYOFFICE_CALLBACK_BASE": &s.OnlyOfficeCallbackBase, "ONLYOFFICE_SECRET": &s.OnlyOfficeSecret,
	} {
		if env, ok := os.LookupEnv("GODOCS_" + name); ok {
			*value = env
		}
	}
	for name, value := range map[string]*int{"PORT": &s.Port, "WORKERS": &s.Workers, "QUEUE_SIZE": &s.QueueSize, "TASK_TIMEOUT_SECONDS": &s.TaskTimeoutSeconds, "RESULT_HOURS": &s.ResultHours, "KEEP_VERSIONS": &s.KeepVersions} {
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
	for name, value := range map[string]*bool{"HTTP3": &s.HTTP3, "OPEN_BROWSER": &s.OpenBrowser, "AUTO_ENGINES": &s.AutoEngines} {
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
	return s, s.validate()
}

func (s Settings) Address() string    { return net.JoinHostPort(s.Host, strconv.Itoa(s.Port)) }
func (s Settings) UploadBytes() int64 { return s.MaxUploadMiB << 20 }
func (s Settings) TaskTimeout() time.Duration {
	return time.Duration(s.TaskTimeoutSeconds) * time.Second
}
func (s Settings) ResultLifetime() time.Duration { return time.Duration(s.ResultHours) * time.Hour }

func Origin(raw string) (*url.URL, error) {
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || u.RawPath != "" || (u.Path != "" && u.Path != "/") || (u.Scheme != "http" && u.Scheme != "https") {
		return nil, errors.New("expected an HTTP(S) origin")
	}
	u.Path = ""
	return u, nil
}

func (s Settings) validate() error {
	if s.Host == "" || s.Port < 1 || s.Port > 65535 || strings.TrimSpace(s.DataDir) == "" ||
		s.MaxUploadMiB < 1 || s.MaxUploadMiB > 256 || s.Workers < 1 || s.Workers > 8 || s.QueueSize < 1 || s.QueueSize > 200 ||
		s.TaskTimeoutSeconds < 5 || s.TaskTimeoutSeconds > 1800 || s.ResultHours < 1 || s.ResultHours > 720 ||
		s.KeepVersions < 2 || s.KeepVersions > 500 {
		return errors.New("configuration value outside supported range")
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
	for name, raw := range map[string]string{"public_origin": s.PublicOrigin, "onlyoffice_url": s.OnlyOfficeURL, "onlyoffice_internal_url": s.OnlyOfficeInternalURL, "onlyoffice_callback_base": s.OnlyOfficeCallbackBase} {
		if raw != "" {
			if _, err := Origin(raw); err != nil {
				return fmt.Errorf("invalid %s", name)
			}
		}
	}
	if s.OnlyOfficeURL != "" || s.OnlyOfficeInternalURL != "" || s.OnlyOfficeCallbackBase != "" {
		if s.OnlyOfficeURL == "" || s.OnlyOfficeInternalURL == "" || s.OnlyOfficeCallbackBase == "" || len(s.OnlyOfficeSecret) < 32 {
			return errors.New("ONLYOFFICE requires all three origins and a secret of at least 32 bytes")
		}
	}
	return nil
}
