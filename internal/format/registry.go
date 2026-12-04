package format

import (
	"archive/zip"
	"bufio"
	"bytes"
	"encoding/xml"
	"errors"
	"fmt"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/url"
	"os"
	"path"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/richardlehane/mscfb"
	_ "golang.org/x/image/tiff"
	_ "golang.org/x/image/webp"
)

var ErrInvalid = errors.New("invalid file or unsupported format")

type Entry struct {
	Extension string `json:"extension"`
	MIME      string `json:"mime"`
	Category  string `json:"category"`
	Preview   string `json:"preview,omitempty"`
	Edit      string `json:"edit,omitempty"`
	Create    bool   `json:"create,omitempty"`
}

var entries = []Entry{
	{"docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "word", "office", "office", true},
	{"doc", "application/msword", "word", "", "", false},
	{"odt", "application/vnd.oasis.opendocument.text", "word", "", "", false},
	{"rtf", "application/rtf", "word", "", "", false},
	{"xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "sheet", "office", "office", true},
	{"xls", "application/vnd.ms-excel", "sheet", "", "", false},
	{"ods", "application/vnd.oasis.opendocument.spreadsheet", "sheet", "", "", false},
	{"csv", "text/csv", "sheet", "text", "text", false},
	{"tsv", "text/tab-separated-values", "sheet", "text", "", false},
	{"pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "slide", "office", "office", true},
	{"ppt", "application/vnd.ms-powerpoint", "slide", "", "", false},
	{"odp", "application/vnd.oasis.opendocument.presentation", "slide", "", "", false},
	{"pdf", "application/pdf", "pdf", "pdf", "", false},
	{"md", "text/markdown", "text", "markdown", "text", true},
	{"txt", "text/plain", "text", "text", "text", true},
	{"html", "text/html", "text", "text", "", false},
	{"htm", "text/html", "text", "text", "", false},
	{"epub", "application/epub+zip", "book", "", "", false},
	{"png", "image/png", "image", "image", "", false},
	{"jpg", "image/jpeg", "image", "image", "", false},
	{"jpeg", "image/jpeg", "image", "image", "", false},
	{"webp", "image/webp", "image", "image", "", false},
	{"tiff", "image/tiff", "image", "", "", false},
	{"tif", "image/tiff", "image", "", "", false},
}

type Capability struct {
	Entry
	Upload       bool `json:"upload"`
	SaveOriginal bool `json:"saveOriginal"`
}

func List() []Capability {
	result := make([]Capability, 0, len(entries))
	for _, entry := range entries {
		result = append(result, Capability{Entry: entry, Upload: true, SaveOriginal: entry.Edit != ""})
	}
	return result
}

func Lookup(ext string) (Entry, bool) {
	for _, entry := range entries {
		if ext == entry.Extension {
			return entry, true
		}
	}
	return Entry{}, false
}

func Name(name string) bool {
	return name != "" && name != "." && name != ".." && utf8.ValidString(name) && len(name) <= 240 && strings.TrimSpace(name) == name &&
		!strings.ContainsAny(name, "/\\:<>\x22|?*") && strings.IndexFunc(name, unicode.IsControl) < 0
}

func Extension(name string) string { return strings.ToLower(strings.TrimPrefix(path.Ext(name), ".")) }

func ValidFolder(folder string) bool {
	if folder == "" {
		return true
	}
	parts := strings.Split(folder, "/")
	if len(parts) > 16 || len(folder) > 1024 {
		return false
	}
	for _, part := range parts {
		if !Name(part) {
			return false
		}
	}
	return true
}

func Validate(f *os.File, ext string, size int64) error {
	entry, ok := Lookup(ext)
	if !ok {
		return ErrInvalid
	}
	head := make([]byte, min(size, 512))
	_, err := f.ReadAt(head, 0)
	if err != nil {
		return err
	}
	switch ext {
	case "docx", "xlsx", "pptx", "odt", "ods", "odp", "epub":
		return validateZip(f, entry, size, &packageUsage{})
	case "doc", "xls", "ppt":
		if bytes.HasPrefix(head, []byte{0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1}) && size >= 512 {
			return validateCompound(f, ext, size)
		}
	case "rtf":
		if bytes.HasPrefix(head, []byte("{\\rtf")) {
			return nil
		}
	case "pdf":
		if bytes.HasPrefix(head, []byte("%PDF-")) {
			tail := make([]byte, min(2048, size))
			if _, err := f.ReadAt(tail, size-int64(len(tail))); err == nil && bytes.HasSuffix(bytes.TrimSpace(tail), []byte("%%EOF")) {
				return nil
			}
		}
	case "png", "jpg", "jpeg", "webp", "tif", "tiff":
		cfg, kind, err := image.DecodeConfig(io.NewSectionReader(f, 0, size))
		expected := strings.TrimPrefix(entry.MIME, "image/")
		if err == nil && kind == expected && cfg.Width > 0 && cfg.Height > 0 && cfg.Width <= 12000 && cfg.Height <= 12000 && int64(cfg.Width)*int64(cfg.Height) <= 40_000_000 {
			return nil
		}
	default:
		r := bufio.NewReader(io.NewSectionReader(f, 0, size))
		for {
			c, n, err := r.ReadRune()
			if errors.Is(err, io.EOF) {
				return nil
			}
			if err != nil {
				return err
			}
			if c == utf8.RuneError && n == 1 || c == 0 || (unicode.IsControl(c) && c != '\n' && c != '\r' && c != '\t') {
				break
			}
		}
	}
	return ErrInvalid
}

func validateCompound(f *os.File, ext string, size int64) error {
	reader, err := mscfb.New(io.NewSectionReader(f, 0, size))
	if err != nil {
		return ErrInvalid
	}
	seen := false
	for range 4000 {
		entry, err := reader.Next()
		if errors.Is(err, io.EOF) && seen {
			return nil
		}
		if err != nil {
			break
		}
		name := strings.ToLower(entry.Name)
		if strings.Contains(name, "vba") || name == "macros" {
			break
		}
		if ext == "doc" && name == "worddocument" ||
			ext == "xls" && (name == "workbook" || name == "book") ||
			ext == "ppt" && name == "powerpoint document" {
			seen = true
		}
	}
	return ErrInvalid
}

type packageUsage struct {
	members  int
	expanded uint64
}

func validateZip(f io.ReaderAt, entry Entry, size int64, usage *packageUsage) error {
	z, err := zip.NewReader(f, size)
	if err != nil || len(z.File) > 4000-usage.members {
		return ErrInvalid
	}
	usage.members += len(z.File)
	parts := make(map[string]*zip.File, len(z.File))
	charts := presentationCharts{workbooks: make(map[string]bool), parts: make(map[string]bool)}
	for _, item := range z.File {
		name := strings.TrimSuffix(item.Name, "/")
		key := strings.ToLower(name)
		if !ValidFolder(name) || name == "" || parts[key] != nil || item.Mode()&os.ModeSymlink != 0 || item.Flags&1 != 0 ||
			item.UncompressedSize64 > 96<<20 || item.UncompressedSize64 > max(item.CompressedSize64, 1)*200+1<<20 {
			return fmt.Errorf("%w: invalid package member", ErrInvalid)
		}
		usage.expanded += item.UncompressedSize64
		if usage.expanded > 256<<20 || strings.Contains(key, "vbaproject") || strings.Contains(key, "/activex/") || strings.HasPrefix(key, "scripts/") {
			return fmt.Errorf("%w: unsafe package member or expansion limit", ErrInvalid)
		}
		if strings.Contains(key, "/embeddings/") {
			if entry.Extension != "pptx" || path.Dir(key) != "ppt/embeddings" || path.Ext(key) != ".xlsx" || item.FileInfo().IsDir() {
				return fmt.Errorf("%w: unsafe embedded package member", ErrInvalid)
			}
			charts.workbooks[key] = false
		}
		parts[key] = item
	}
	switch entry.Extension {
	case "odt", "ods", "odp", "epub":
		mime := parts["mimetype"]
		if mime == nil || mime.UncompressedSize64 > 100 {
			return fmt.Errorf("%w: invalid ZIP media type", ErrInvalid)
		}
		r, err := mime.Open()
		if err != nil {
			return fmt.Errorf("%w: missing ZIP media type", ErrInvalid)
		}
		b, err := io.ReadAll(io.LimitReader(r, 101))
		r.Close()
		if err != nil || string(b) != entry.MIME {
			return fmt.Errorf("%w: wrong ZIP media type", ErrInvalid)
		}
		if entry.Extension == "epub" && parts["meta-inf/container.xml"] == nil || entry.Extension != "epub" && parts["content.xml"] == nil {
			return fmt.Errorf("%w: expected document content", ErrInvalid)
		}
	default:
		part := map[string]string{"docx": "word/document.xml", "xlsx": "xl/workbook.xml", "pptx": "ppt/presentation.xml"}[entry.Extension]
		if parts[part] == nil || parts["_rels/.rels"] == nil || parts["[content_types].xml"] == nil {
			return fmt.Errorf("%w: missing Office parts", ErrInvalid)
		}
		contentType := strings.TrimSuffix(entry.MIME, ".document") + ".document.main+xml"
		if entry.Extension == "xlsx" {
			contentType = strings.TrimSuffix(entry.MIME, ".sheet") + ".sheet.main+xml"
		}
		if entry.Extension == "pptx" {
			contentType = strings.TrimSuffix(entry.MIME, ".presentation") + ".presentation.main+xml"
		}
		found := false
		binaryParts := false
		for key := range parts {
			binaryParts = binaryParts || strings.HasSuffix(key, ".bin")
		}
		if !scanXML(parts["[content_types].xml"], func(start xml.StartElement) bool {
			var name, kind string
			for _, a := range start.Attr {
				switch a.Name.Local {
				case "PartName":
					name = a.Value
				case "ContentType":
					kind = a.Value
				}
			}
			if name == "/"+part && kind == contentType {
				found = true
			}
			kind = strings.ToLower(kind)
			charts.recordChart(name, kind, start, parts)
			return !strings.Contains(kind, "macroenabled") &&
				(!strings.Contains(kind, "vbaproject") || start.Name.Local == "Default" && !binaryParts)
		}) || !found {
			return fmt.Errorf("%w: invalid Office manifest", ErrInvalid)
		}
	}
	for key, item := range parts {
		if strings.HasSuffix(key, ".rels") || strings.HasSuffix(key, ".xml") || strings.HasSuffix(key, ".xhtml") {
			if !scanXML(item, func(start xml.StartElement) bool {
				var mode, kind, target string
				for _, attr := range start.Attr {
					switch attr.Name.Local {
					case "TargetMode":
						mode = attr.Value
					case "Type":
						kind = attr.Value
					case "Target":
						target = attr.Value
					}
				}
				if strings.EqualFold(mode, "External") {
					if !strings.HasSuffix(kind, "/hyperlink") {
						return false
					}
					link, err := url.Parse(target)
					return err == nil && link.User == nil && (link.Scheme == "mailto" || (link.Scheme == "https" || link.Scheme == "http") && link.Hostname() != "")
				}
				return charts.checkRelationship(key, start, mode, kind, target)
			}) {
				return fmt.Errorf("%w: unsafe or malformed XML part", ErrInvalid)
			}
		}
	}
	return charts.validateWorkbooks(parts, usage)
}

func scanXML(file *zip.File, accept func(xml.StartElement) bool) bool {
	r, err := file.Open()
	if err != nil {
		return false
	}
	defer r.Close()
	d := xml.NewDecoder(r)
	depth, roots := 0, 0
	for {
		token, err := d.Token()
		if errors.Is(err, io.EOF) {
			return depth == 0 && roots == 1
		}
		if err != nil {
			return false
		}
		switch value := token.(type) {
		case xml.Directive:
			if !strings.HasSuffix(strings.ToLower(file.Name), ".xhtml") || !strings.EqualFold(strings.TrimSpace(string(value)), "DOCTYPE html") {
				return false
			}
		case xml.StartElement:
			if depth == 0 {
				roots++
			}
			depth++
			if depth > 128 || roots > 1 || !accept(value) {
				return false
			}
		case xml.EndElement:
			depth--
		}
	}
}
