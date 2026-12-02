package format

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"fmt"
	"io"
	"sort"
	"strings"

	"github.com/xuri/excelize/v2"
)

const (
	packageNS = "http://schemas.openxmlformats.org/package/2006/"
	officeNS  = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
	wordNS    = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
)

//go:embed templates/blank.pptx
var blankSlides []byte

func relationship(id, kind, target string) string {
	return fmt.Sprintf("<Relationship Id=%q Type=%q Target=%q/>", id, officeNS+"/"+kind, target)
}
func relationships(items ...string) string {
	return "<Relationships xmlns=\"" + packageNS + "relationships\">" + strings.Join(items, "") + "</Relationships>"
}

func Blank(ext string) (io.Reader, error) {
	switch ext {
	case "md", "txt":
		return strings.NewReader(""), nil
	case "xlsx":
		book := excelize.NewFile()
		defer book.Close()
		return book.WriteToBuffer()
	case "docx":
		return Word(nil)
	case "pptx":
		return bytes.NewReader(blankSlides), nil
	}
	return nil, ErrInvalid
}

func Word(lines []string) (io.Reader, error) {
	var doc bytes.Buffer
	doc.WriteString("<w:document xmlns:w=\"" + wordNS + "\"><w:body>")
	for _, line := range lines {
		doc.WriteString("<w:p><w:r><w:t xml:space=\"preserve\">")
		for _, c := range line {
			switch c {
			case '&':
				doc.WriteString("&amp;")
			case '<':
				doc.WriteString("&lt;")
			case '>':
				doc.WriteString("&gt;")
			default:
				if c >= 0x20 && c != 0xfffe && c != 0xffff || c == '\t' {
					doc.WriteRune(c)
				}
			}
		}
		doc.WriteString("</w:t></w:r></w:p>")
	}
	doc.WriteString("<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/></w:sectPr></w:body></w:document>")
	return packageFile("word/document.xml", map[string]string{"word/document.xml": doc.String()},
		map[string]string{"word/document.xml": "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"})
}

func packageFile(main string, files, types map[string]string) (io.Reader, error) {
	var manifest strings.Builder
	manifest.WriteString("<Types xmlns=\"" + packageNS + "content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>")
	keys := make([]string, 0, len(types))
	for name := range types {
		keys = append(keys, name)
	}
	sort.Strings(keys)
	for _, name := range keys {
		fmt.Fprintf(&manifest, "<Override PartName=%q ContentType=%q/>", "/"+name, types[name])
	}
	manifest.WriteString("</Types>")
	files["[Content_Types].xml"] = manifest.String()
	files["_rels/.rels"] = relationships(relationship("rId1", "officeDocument", main))
	var out bytes.Buffer
	z := zip.NewWriter(&out)
	keys = keys[:0]
	for name := range files {
		keys = append(keys, name)
	}
	sort.Strings(keys)
	for _, name := range keys {
		w, err := z.Create(name)
		if err != nil {
			return nil, err
		}
		if _, err = io.WriteString(w, files[name]); err != nil {
			return nil, err
		}
	}
	if err := z.Close(); err != nil {
		return nil, err
	}
	return &out, nil
}
