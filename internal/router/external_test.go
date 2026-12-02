package router

import (
	"archive/zip"
	"bytes"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/engine"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/xuri/excelize/v2"
)

func TestMain(m *testing.M) {
	if len(os.Args) > 1 && os.Args[1] == "sandbox-exec" {
		if engine.SandboxExec(os.Args[2:]) != nil {
			os.Exit(1)
		}
		os.Exit(0)
	}
	os.Exit(m.Run())
}

func fixture(t *testing.T, name string) []byte {
	t.Helper()
	file, err := os.ReadFile(filepath.Join("..", "..", "testdata", name))
	if err != nil {
		t.Fatal(err)
	}
	return file
}

func wordXML(t *testing.T, data []byte) string {
	t.Helper()
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	f, err := z.Open("word/document.xml")
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	b, err := io.ReadAll(f)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestComplexFixtures(t *testing.T) {
	a, stop := testApp(t, t.TempDir(), "")
	defer stop()
	for _, name := range []string{"plain.docx", "report.docx", "workbook.xlsx", "slides.pptx", "scanned.pdf", "sample.png", "sample.md"} {
		t.Run(name, func(t *testing.T) {
			data := fixture(t, name)
			doc := a.upload(name, data)
			if !doc.Version.Created.IsZero() && doc.Version.Size != int64(len(data)) {
				t.Fatal("size mismatch")
			}
			download, _ := a.request("GET", "/documents/"+doc.ID+"/download", nil, "", 200, nil)
			if !bytes.Equal(data, download) {
				t.Fatal("document bytes changed")
			}
		})
	}
	book, err := excelize.OpenReader(bytes.NewReader(fixture(t, "workbook.xlsx")))
	if err != nil {
		t.Fatal(err)
	}
	defer book.Close()
	if len(book.GetSheetList()) != 2 {
		t.Fatal("expected two worksheets")
	}
	if formula, err := book.GetCellFormula("Overview", "B4"); err != nil || formula != "SUM(B2:B3)" {
		t.Fatalf("formula %q: %v", formula, err)
	}
	if word := wordXML(t, fixture(t, "report.docx")); !strings.Contains(word, "项目报告") || !strings.Contains(word, "<w:tbl>") || !strings.Contains(word, "<w:drawing>") {
		t.Fatal("rich Word fixture is missing content")
	}
	assertPDF(t, fixture(t, "scanned.pdf"), 1)
}

func TestExternalConversions(t *testing.T) {
	if os.Getenv("GODOCS_TEST_EXTERNAL") != "1" {
		t.Skip("set GODOCS_TEST_EXTERNAL=1 and configured engine executable paths")
	}
	s, err := config.Load("config/config.yaml")
	if err != nil {
		t.Fatal(err)
	}
	app, stop := testAppWithSettings(t, t.TempDir(), s)
	defer stop()
	for _, item := range []struct {
		name, operation string
		pages           int
	}{
		{"report.docx", "docx-pdf", 1}, {"workbook.xlsx", "xlsx-pdf", 2}, {"slides.pptx", "pptx-pdf", 2}, {"sample.md", "md-pdf", 1},
	} {
		t.Run(item.operation, func(t *testing.T) {
			a := *app
			a.t = t
			if s.LibreOffice == "" {
				t.Skip("LibreOffice is unavailable")
			}
			doc := a.upload(item.name, fixture(t, item.name))
			_, pdf := a.task(model.TaskRequest{Operation: item.operation, Documents: []string{doc.ID}})
			assertPDF(t, pdf, item.pages)
		})
	}
	t.Run("html-pdf", func(t *testing.T) {
		a := *app
		a.t = t
		if s.LibreOffice == "" {
			t.Skip("LibreOffice is unavailable")
		}
		doc := a.upload("print.html", []byte("<h1>GoDocs HTML report</h1><p>Print this heading.</p>"))
		_, pdf := a.task(model.TaskRequest{Operation: "html-pdf", Documents: []string{doc.ID}})
		assertPDF(t, pdf, 1)
	})
	t.Run("PDF-to-editable-Word", func(t *testing.T) {
		a := *app
		a.t = t
		if s.PDFToText == "" {
			t.Skip("pdftotext is unavailable")
		}
		doc := a.upload("editable.pdf", textPDF())
		_, word := a.task(model.TaskRequest{Operation: "pdf-docx", Documents: []string{doc.ID}})
		if !strings.Contains(wordXML(t, word), "GoDocs editable text") {
			t.Fatal("PDF text is missing from the Word document")
		}
	})
	t.Run("PDF-to-images", func(t *testing.T) {
		a := *app
		a.t = t
		if s.PDFToPPM == "" {
			t.Skip("pdftoppm is unavailable")
		}
		doc := a.upload("render.pdf", textPDF())
		for _, operation := range []string{"pdf-png", "pdf-jpg"} {
			_, data := a.task(model.TaskRequest{Operation: operation, Documents: []string{doc.ID}, Pages: "1", DPI: 100})
			z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
			if err != nil || len(z.File) != 1 {
				t.Fatalf("%s: invalid image archive: %v", operation, err)
			}
		}
	})
	t.Run("Pandoc-round-trip", func(t *testing.T) {
		a := *app
		a.t = t
		if s.Pandoc == "" {
			t.Skip("Pandoc is unavailable")
		}
		doc := a.upload("pandoc.md", fixture(t, "sample.md"))
		_, word := a.task(model.TaskRequest{Operation: "md-docx", Documents: []string{doc.ID}})
		if !strings.Contains(wordXML(t, word), "GoDocs Markdown") {
			t.Fatal("Markdown content missing from DOCX")
		}
		back := a.upload("pandoc.docx", word)
		_, md := a.task(model.TaskRequest{Operation: "docx-md", Documents: []string{back.ID}})
		if !bytes.Contains(md, []byte("GoDocs Markdown")) {
			t.Fatal("round-trip Markdown missing source title")
		}
		_, epub := a.task(model.TaskRequest{Operation: "md-epub", Documents: []string{doc.ID}})
		book := a.upload("pandoc.epub", epub)
		_, md = a.task(model.TaskRequest{Operation: "epub-md", Documents: []string{book.ID}})
		if !bytes.Contains(md, []byte("GoDocs Markdown")) {
			t.Fatal("EPUB round-trip missing source title")
		}
	})
	t.Run("OCR", func(t *testing.T) {
		a := *app
		a.t = t
		if s.Tesseract == "" || s.PDFToPPM == "" {
			t.Skip("Tesseract or pdftoppm is unavailable")
		}
		scan := a.upload("ocr.pdf", fixture(t, "scanned.pdf"))
		_, text := a.task(model.TaskRequest{Operation: "pdf-ocr", Documents: []string{scan.ID}, Language: "eng"})
		if !bytes.Contains(bytes.ToLower(text), []byte("editable text recognition")) {
			t.Fatal("OCR did not recover the fixture text")
		}
		if s.PDFToText != "" {
			_, word := a.task(model.TaskRequest{Operation: "pdf-docx", Documents: []string{scan.ID}})
			if !strings.Contains(strings.ToLower(wordXML(t, word)), "editable text recognition") {
				t.Fatal("the scan did not become editable Word text")
			}
		}
	})
}
