package engine

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/format"
	"github.com/MARETU01/godocs/internal/model"
)

var ErrUnavailable = errors.New("conversion engine is unavailable")
var ErrOptions = errors.New("invalid conversion parameters")
var ErrProcessing = errors.New("engine could not process this document")
var ErrNoText = errors.New("no extractable text was found")
var ErrOutputLimit = errors.New("conversion output exceeds the limit")

type Run struct {
	Work    string
	Files   []string
	Output  string
	Request model.TaskRequest
	Stage   func(string)
}

type Converter interface {
	Operation() model.Operation
	Convert(context.Context, Run) error
}

type adapter struct {
	op      model.Operation
	convert func(context.Context, Run) error
}

func (a adapter) Operation() model.Operation { return a.op }
func (a adapter) Convert(ctx context.Context, run Run) error {
	if !a.op.Available {
		return ErrUnavailable
	}
	return a.convert(ctx, run)
}

type Registry struct {
	operations []model.Operation
	converters map[string]Converter
	languages  []string
}

func executable(configured string) string {
	if configured == "" {
		return ""
	}
	path, err := exec.LookPath(configured)
	if err != nil {
		return ""
	}
	path, err = filepath.Abs(path)
	if err != nil {
		return ""
	}
	return path
}

func New(s config.Settings) *Registry {
	r := &Registry{converters: map[string]Converter{}}
	office := executable(s.LibreOffice)
	if runtime.GOOS == "linux" && filepath.Base(office) == "soffice" {
		// The launcher's desktop splash process creates its own IPC and
		// process tree. The native executable supports the headless flags.
		if launcher, err := filepath.EvalSymlinks(office); err == nil {
			binary := filepath.Join(filepath.Dir(launcher), "soffice.bin")
			if info, err := os.Stat(binary); err == nil && info.Mode().IsRegular() && info.Mode().Perm()&0111 != 0 {
				office = binary
			}
		}
	}
	tools := commands{office: office, pandoc: executable(s.Pandoc), text: executable(s.PDFToText), raster: executable(s.PDFToPPM), ocr: executable(s.Tesseract)}
	if !sandboxAvailable() {
		tools = commands{}
	}
	for _, name := range strings.Split(s.OCRLanguages, "+") {
		if languageCode.MatchString(name) && !slices.Contains(r.languages, name) {
			r.languages = append(r.languages, name)
		}
	}
	pdf := []string{"pdf"}
	images := []string{"png", "jpg", "jpeg", "webp", "tif", "tiff"}
	add := func(id string, inputs []string, output, engine string, available, multiple, batch bool, limit string, options []string, run func(context.Context, Run) error) {
		op := model.Operation{ID: id, Inputs: inputs, Output: output, Engine: engine, Available: available, Multiple: multiple, Batch: batch, Parameters: options, Limitation: limit}
		local := serverProvider(engine, available)
		op.Providers = append([]model.Provider{local}, browserProviders(id)...)
		r.operations = append(r.operations, op)
		r.converters[id] = adapter{op, run}
	}
	add("md-html", []string{"md"}, "html", "goldmark", true, false, true, "html", nil, markdownHTML)
	add("csv-xlsx", []string{"csv", "tsv"}, "xlsx", "excelize", true, false, true, "values", nil, csvWorkbook)
	add("xlsx-csv", []string{"xlsx"}, "csv", "excelize", true, false, true, "firstSheet", nil, workbookCSV)
	for _, ext := range []string{"docx", "pptx", "xlsx", "md", "html"} {
		inputs := []string{ext}
		if ext == "html" {
			inputs = append(inputs, "htm")
		}
		add(ext+"-pdf", inputs, "pdf", "libreoffice", tools.office != "", false, true, "layout", nil, tools.officeConvert("pdf"))
	}
	for _, pair := range [][2]string{{"doc", "docx"}, {"docx", "doc"}, {"xls", "xlsx"}, {"xlsx", "xls"}, {"ppt", "pptx"}, {"pptx", "ppt"}, {"odt", "docx"}, {"docx", "odt"}, {"ods", "xlsx"}, {"xlsx", "ods"}, {"odp", "pptx"}, {"pptx", "odp"}, {"txt", "docx"}, {"docx", "txt"}} {
		add(pair[0]+"-"+pair[1], []string{pair[0]}, pair[1], "libreoffice", tools.office != "", false, true, "layout", nil, tools.officeConvert(pair[1]))
	}
	for _, pair := range [][2]string{{"md", "docx"}, {"docx", "md"}, {"md", "epub"}, {"epub", "md"}, {"docx", "html"}, {"html", "docx"}} {
		add(pair[0]+"-"+pair[1], []string{pair[0]}, pair[1], "pandoc", tools.pandoc != "", false, true, "structure", nil, tools.pandocConvert(pair[0], pair[1]))
	}
	add("pdf-docx", pdf, "docx", "poppler+tesseract", tools.text != "", false, true, "pdfWord", nil, tools.pdfWord(r.languages))
	add("pdf-txt", pdf, "txt", "poppler", tools.text != "", false, true, "textOnly", nil, tools.pdfText("txt"))
	add("pdf-md", pdf, "md", "poppler", tools.text != "", false, true, "textOnly", nil, tools.pdfText("md"))
	for _, ext := range []string{"png", "jpg"} {
		add("pdf-"+ext, pdf, "zip", "poppler", tools.raster != "", false, true, "imageZip", []string{"pages", "dpi"}, tools.pdfImages(ext, false))
		add("pptx-"+ext, []string{"pptx"}, "zip", "libreoffice+poppler", tools.office != "" && tools.raster != "", false, true, "imageZip", []string{"pages", "dpi"}, tools.pdfImages(ext, true))
	}
	for _, op := range []struct {
		id, out  string
		params   []string
		multiple bool
	}{
		{"pdf-merge", "pdf", nil, true},
		{"pdf-split", "zip", nil, false},
		{"pdf-compress", "pdf", nil, false},
		{"pdf-extract", "pdf", []string{"pages"}, false},
		{"pdf-delete", "pdf", []string{"pages"}, false},
		{"pdf-rotate", "pdf", []string{"pages", "rotation"}, false},
		{"pdf-reorder", "pdf", []string{"pages"}, false},
		{"pdf-watermark", "pdf", []string{"pages", "text"}, false},
		{"pdf-page-numbers", "pdf", nil, false},
		{"pdf-encrypt", "pdf", []string{"password"}, false},
		{"pdf-decrypt", "pdf", []string{"password"}, false},
		{"pdf-metadata", "txt", nil, false},
		{"pdf-set-metadata", "pdf", []string{"text"}, false},
	} {
		add(op.id, pdf, op.out, "pdfcpu", true, op.multiple, false, "signature", op.params, pdfTool)
	}
	add("images-pdf", []string{"png", "jpg", "jpeg", "tif", "tiff"}, "pdf", "pdfcpu", true, true, false, "signature", nil, pdfTool)
	add("image-txt", images, "txt", "tesseract", tools.ocr != "" && len(r.languages) > 0, false, true, "ocr", []string{"language"}, tools.ocrRun("txt", false))
	add("image-docx", images, "docx", "tesseract", tools.ocr != "" && len(r.languages) > 0, false, true, "ocr", []string{"language"}, tools.ocrRun("docx", false))
	add("pdf-ocr", pdf, "txt", "poppler+tesseract", tools.ocr != "" && tools.raster != "" && len(r.languages) > 0, false, true, "ocr", []string{"language"}, tools.ocrRun("txt", true))
	return r
}

func (r *Registry) Operations() []model.Operation    { return slices.Clone(r.operations) }
func (r *Registry) Languages() []string              { return slices.Clone(r.languages) }
func (r *Registry) Find(id string) (Converter, bool) { v, ok := r.converters[id]; return v, ok }

var pageSyntax = regexp.MustCompile(`^[1-9][0-9]{0,3}(-[1-9][0-9]{0,3})?(,[1-9][0-9]{0,3}(-[1-9][0-9]{0,3})?)*$`)
var languageCode = regexp.MustCompile(`^[a-zA-Z0-9_]{2,24}$`)

func (r *Registry) Validate(req model.TaskRequest) (Converter, error) {
	c, ok := r.Find(req.Operation)
	if !ok {
		return nil, ErrOptions
	}
	o := c.Operation()
	if req.Provider != "" && req.Provider != o.Providers[0].ID {
		return nil, ErrOptions
	}
	if !o.Available {
		return nil, ErrUnavailable
	}
	n := len(req.Documents)
	if n < 1 || n > 16 || n > 1 && !o.Multiple && !o.Batch || req.Operation == "pdf-merge" && n < 2 {
		return nil, ErrOptions
	}
	has := func(k string) bool { return slices.Contains(o.Parameters, k) }
	if req.Pages != "" && (!has("pages") || len(req.Pages) > 250 || !pageSyntax.MatchString(req.Pages)) ||
		req.Rotation != 0 && (!has("rotation") || !slices.Contains([]int{90, 180, 270}, req.Rotation)) ||
		req.DPI != 0 && (!has("dpi") || req.DPI < 72 || req.DPI > 250) ||
		req.Language != "" && (!has("language") || !slices.Contains(r.languages, req.Language)) ||
		req.PDFWordMode != "" ||
		req.Password != "" && !has("password") || has("password") && (len(req.Password) < 1 || len(req.Password) > 127) ||
		req.Text != "" && !has("text") || has("text") && (strings.TrimSpace(req.Text) == "" || len(req.Text) > 160) ||
		req.Filename != "" && !format.Name(req.Filename) {
		return nil, ErrOptions
	}
	if req.Pages == "" && slices.Contains([]string{"pdf-extract", "pdf-delete", "pdf-reorder"}, req.Operation) ||
		req.Rotation == 0 && has("rotation") || req.Pages != "" && has("dpi") && strings.Contains(req.Pages, ",") {
		return nil, ErrOptions
	}
	return c, nil
}
