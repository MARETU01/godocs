package config

import (
	"errors"
	"strings"

	"github.com/goccy/go-yaml"
)

// yamlSettings accepts both layouts. Pointers distinguish a missing grouped
// setting from an explicit false, zero, empty string, or empty list.
type yamlSettings struct {
	Settings `yaml:",inline"`
	Server   struct {
		Host         *string `yaml:"host"`
		Port         *int    `yaml:"port"`
		OpenBrowser  *bool   `yaml:"open_browser"`
		PublicOrigin *string `yaml:"public_origin"`
		TLS          struct {
			CertFile *string `yaml:"cert_file"`
			KeyFile  *string `yaml:"key_file"`
		} `yaml:"tls"`
		HTTP3 struct {
			Enabled *bool `yaml:"enabled"`
		} `yaml:"http3"`
	} `yaml:"server"`
	Auth struct {
		Password       *string   `yaml:"password"`
		TrustedProxies *[]string `yaml:"trusted_proxies"`
	} `yaml:"auth"`
	Storage struct {
		DataDir      *string `yaml:"data_dir"`
		MaxUploadMiB *int64  `yaml:"max_upload_mib"`
		KeepVersions *int    `yaml:"keep_versions"`
	} `yaml:"storage"`
	Tasks struct {
		Workers            *int `yaml:"workers"`
		QueueSize          *int `yaml:"queue_size"`
		TaskTimeoutSeconds *int `yaml:"task_timeout_seconds"`
		ResultHours        *int `yaml:"result_hours"`
	} `yaml:"tasks"`
	Logging struct {
		Level *string `yaml:"level"`
	} `yaml:"logging"`
	Engines struct {
		AutoDiscover *bool   `yaml:"auto_discover"`
		LibreOffice  *string `yaml:"libreoffice"`
		Pandoc       *string `yaml:"pandoc"`
		PDFToText    *string `yaml:"pdftotext"`
		PDFToPPM     *string `yaml:"pdftoppm"`
		Tesseract    *string `yaml:"tesseract"`
		OCRLanguages *string `yaml:"ocr_languages"`
	} `yaml:"engines"`
}

func decodeYAML(data []byte, settings *Settings) error {
	file := yamlSettings{Settings: *settings}
	if err := yaml.UnmarshalWithOptions(data, &file, yaml.Strict()); err != nil {
		// Decoder errors may contain configuration values, including secrets.
		return errors.New("invalid YAML configuration")
	}

	s := file.Settings
	setIfPresent(&s.Host, file.Server.Host)
	setIfPresent(&s.Port, file.Server.Port)
	setIfPresent(&s.OpenBrowser, file.Server.OpenBrowser)
	setIfPresent(&s.PublicOrigin, file.Server.PublicOrigin)
	setIfPresent(&s.TLSCert, file.Server.TLS.CertFile)
	setIfPresent(&s.TLSKey, file.Server.TLS.KeyFile)
	setIfPresent(&s.HTTP3, file.Server.HTTP3.Enabled)
	setIfPresent(&s.Password, file.Auth.Password)
	if file.Auth.TrustedProxies != nil {
		for _, proxy := range *file.Auth.TrustedProxies {
			if proxy == "" || strings.ContainsAny(proxy, ", \t\r\n") {
				return errors.New("invalid auth.trusted_proxies address or CIDR")
			}
		}
		s.TrustedProxies = strings.Join(*file.Auth.TrustedProxies, ",")
	}
	setIfPresent(&s.DataDir, file.Storage.DataDir)
	setIfPresent(&s.MaxUploadMiB, file.Storage.MaxUploadMiB)
	setIfPresent(&s.KeepVersions, file.Storage.KeepVersions)
	setIfPresent(&s.Workers, file.Tasks.Workers)
	setIfPresent(&s.QueueSize, file.Tasks.QueueSize)
	setIfPresent(&s.TaskTimeoutSeconds, file.Tasks.TaskTimeoutSeconds)
	setIfPresent(&s.ResultHours, file.Tasks.ResultHours)
	setIfPresent(&s.LogLevel, file.Logging.Level)
	setIfPresent(&s.AutoEngines, file.Engines.AutoDiscover)
	setIfPresent(&s.LibreOffice, file.Engines.LibreOffice)
	setIfPresent(&s.Pandoc, file.Engines.Pandoc)
	setIfPresent(&s.PDFToText, file.Engines.PDFToText)
	setIfPresent(&s.PDFToPPM, file.Engines.PDFToPPM)
	setIfPresent(&s.Tesseract, file.Engines.Tesseract)
	setIfPresent(&s.OCRLanguages, file.Engines.OCRLanguages)
	*settings = s
	return nil
}

func setIfPresent[T any](target *T, value *T) {
	if value != nil {
		*target = *value
	}
}
