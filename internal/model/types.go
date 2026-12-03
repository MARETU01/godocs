package model

import "time"

type Version struct {
	ID      string    `json:"id"`
	Size    int64     `json:"size"`
	SHA256  string    `json:"sha256"`
	Created time.Time `json:"created"`
	Source  string    `json:"source"`
}

type Document struct {
	ID       string     `json:"id"`
	Name     string     `json:"name"`
	Folder   string     `json:"folder,omitempty"`
	Format   string     `json:"format,omitempty"`
	Created  time.Time  `json:"created"`
	Updated  time.Time  `json:"updated"`
	Opened   *time.Time `json:"opened,omitempty"`
	Version  Version    `json:"version"`
	Versions []Version  `json:"versions,omitempty"`
}

const (
	Queued      = "queued"
	Running     = "running"
	Succeeded   = "succeeded"
	Failed      = "failed"
	Cancelled   = "cancelled"
	Interrupted = "interrupted"
)

type Operation struct {
	ID         string     `json:"id"`
	Inputs     []string   `json:"inputs"`
	Output     string     `json:"output"`
	Engine     string     `json:"engine"`
	Available  bool       `json:"available"`
	Multiple   bool       `json:"multiple,omitempty"`
	Batch      bool       `json:"batch,omitempty"`
	Parameters []string   `json:"parameters,omitempty"`
	Limitation string     `json:"limitation,omitempty"`
	Providers  []Provider `json:"providers"`
}

// Provider describes an execution option. Browser availability is determined on the device.
type Provider struct {
	ID           string   `json:"id"`
	Engine       string   `json:"engine"`
	Target       string   `json:"executionTarget"`
	Version      string   `json:"version,omitempty"`
	Available    bool     `json:"available"`
	Builtin      bool     `json:"builtin"`
	Experimental bool     `json:"experimental,omitempty"`
	Unavailable  string   `json:"unavailableReason,omitempty"`
	Inputs       []string `json:"inputs,omitempty"`
	Parameters   []string `json:"parameters,omitempty"`
	Limitation   string   `json:"limitation,omitempty"`
}

type TaskRequest struct {
	Operation   string   `json:"operation"`
	Provider    string   `json:"providerId,omitempty"`
	Documents   []string `json:"documents"`
	Pages       string   `json:"pages,omitempty"`
	Rotation    int      `json:"rotation,omitempty"`
	DPI         int      `json:"dpi,omitempty"`
	Language    string   `json:"language,omitempty"`
	PDFWordMode string   `json:"pdfWordMode,omitempty"`
	Text        string   `json:"text,omitempty"`
	Filename    string   `json:"filename,omitempty"`
	Password    string   `json:"password,omitempty"`
}

type Input struct {
	Document string `json:"document"`
	Version  string `json:"version"`
	Format   string `json:"format"`
	Name     string `json:"name"`
}

type Task struct {
	ID            string      `json:"id"`
	Operation     string      `json:"operation"`
	Status        string      `json:"status"`
	Stage         string      `json:"stage"`
	Error         string      `json:"error,omitempty"`
	Name          string      `json:"name,omitempty"`
	Size          int64       `json:"size,omitempty"`
	Created       time.Time   `json:"created"`
	Updated       time.Time   `json:"updated"`
	Expires       *time.Time  `json:"expires,omitempty"`
	Inputs        []Input     `json:"inputs"`
	Request       TaskRequest `json:"request"`
	NeedsPassword bool        `json:"needsPassword,omitempty"`
}
