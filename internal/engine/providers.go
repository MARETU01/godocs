package engine

import (
	"runtime/debug"

	"github.com/MARETU01/godocs/internal/model"
)

var nativeVersions = func() map[string]string {
	modules := map[string]string{
		"github.com/yuin/goldmark":    "goldmark",
		"github.com/xuri/excelize/v2": "excelize",
		"github.com/pdfcpu/pdfcpu":    "pdfcpu",
	}
	versions := make(map[string]string, len(modules))
	if info, ok := debug.ReadBuildInfo(); ok {
		for _, dep := range info.Deps {
			if name := modules[dep.Path]; name != "" {
				versions[name] = dep.Version
			}
		}
	}
	return versions
}()

func serverProvider(name string, available bool) model.Provider {
	p := model.Provider{ID: name, Engine: name, Target: "external-cli", Available: available}
	switch name {
	case "goldmark", "excelize", "pdfcpu":
		p.Target, p.Builtin, p.Version = "native-go", true, nativeVersions[name]
	}
	if !available {
		p.Unavailable = "engineRequired"
	}
	return p
}

func browserProviders(id string) []model.Provider {
	p := model.Provider{Target: "browser-js", Builtin: true, Unavailable: "browserCheck"}
	switch id {
	case "docx-pdf", "xlsx-pdf", "pptx-pdf":
		p.ID, p.Engine, p.Target = "libreoffice-wasm", "LibreOffice", "browser-wasm"
		p.Limitation = "browserLibreOffice"
	case "md-docx", "docx-md", "md-epub", "epub-md", "docx-html", "html-docx":
		p.ID, p.Engine, p.Target = "pandoc-wasm", "Pandoc", "browser-wasm"
		p.Limitation = "browserPandoc"
	case "pdf-png", "pdf-jpg":
		p.ID, p.Engine, p.Limitation = "pdfjs", "PDF.js", "browserRaster"
	case "pdf-docx":
		p.ID, p.Engine, p.Target = "pdfjs-ocr", "PDF.js + Tesseract.js", "browser-wasm"
		p.Parameters = []string{"pages", "language", "pdfWordMode"}
		p.Limitation = "pdfWordLayout"
	case "pdf-txt", "pdf-md", "pdf-ocr":
		p.ID, p.Engine, p.Target = "pdfjs-ocr", "PDF.js + Tesseract.js", "browser-wasm"
		p.Parameters = []string{"pages", "language"}
		p.Limitation = "browserPDFText"
	case "image-txt", "image-docx":
		p.ID, p.Engine, p.Target = "tesseract-wasm", "Tesseract.js", "browser-wasm"
		p.Inputs = []string{"png", "jpg", "jpeg", "webp"}
		p.Limitation = "ocr"
	case "txt-docx":
		p.ID, p.Engine, p.Limitation = "text-docx", "GoDocs", "browserWord"
	default:
		return nil
	}
	return []model.Provider{p}
}
