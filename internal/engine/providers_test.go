package engine

import (
	"errors"
	"testing"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/model"
)

func TestBrowserProvidersAreNotServerConverters(t *testing.T) {
	r := New(config.Settings{})
	request := model.TaskRequest{Operation: "pdf-txt", Provider: "pdfjs-ocr", Documents: []string{"document"}}
	if _, err := r.Validate(request); !errors.Is(err, ErrOptions) {
		t.Fatalf("browser provider admitted by server: %v", err)
	}
	c, ok := r.Find("pdf-txt")
	if !ok {
		t.Fatal("missing PDF operation")
	}
	op := c.Operation()
	if op.Available || len(op.Providers) != 2 || op.Providers[1].Available || op.Providers[1].Target != "browser-wasm" {
		t.Fatalf("unexpected capability %+v", op)
	}
	native := model.TaskRequest{Operation: "md-html", Documents: []string{"document"}}
	if _, err := r.Validate(native); err != nil {
		t.Fatalf("legacy request: %v", err)
	}
	native.Provider = "goldmark"
	if _, err := r.Validate(native); err != nil {
		t.Fatalf("explicit native provider: %v", err)
	}
}
