package engine

import (
	"errors"
	"slices"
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

func TestPDFWordModeIsBrowserOnly(t *testing.T) {
	r := New(config.Settings{})
	converter, ok := r.Find("pdf-docx")
	if !ok {
		t.Fatal("missing PDF to Word operation")
	}
	providers := converter.Operation().Providers
	if len(providers) != 2 || slices.Contains(providers[0].Parameters, "pdfWordMode") ||
		!slices.Contains(providers[1].Parameters, "pdfWordMode") {
		t.Fatalf("unexpected PDF to Word providers: %+v", providers)
	}
	if _, err := r.Validate(model.TaskRequest{Operation: "md-html", Documents: []string{"document"}, PDFWordMode: "image"}); !errors.Is(err, ErrOptions) {
		t.Fatalf("server accepted a browser-only option: %v", err)
	}
}
