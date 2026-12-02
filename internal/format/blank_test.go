package format

import (
	"io"
	"os"
	"path/filepath"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestBlankFormats(t *testing.T) {
	for _, ext := range []string{"docx", "pptx", "xlsx", "md", "txt"} {
		t.Run(ext, func(t *testing.T) {
			r, err := Blank(ext)
			if err != nil {
				t.Fatal(err)
			}
			f, err := os.Create(filepath.Join(t.TempDir(), "blank."+ext))
			if err != nil {
				t.Fatal(err)
			}
			defer f.Close()
			n, err := io.Copy(f, r)
			if err != nil {
				t.Fatal(err)
			}
			if err = Validate(f, ext, n); err != nil {
				t.Fatal(err)
			}
			if ext == "xlsx" {
				book, err := excelize.OpenFile(f.Name())
				if err != nil {
					t.Fatal(err)
				}
				defer book.Close()
				if len(book.GetSheetList()) != 1 {
					t.Fatal("expected a single blank worksheet")
				}
			}
		})
	}
}
