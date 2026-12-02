package engine

import (
	"archive/zip"
	"io"
	"os"
	"path/filepath"
	"testing"

	"github.com/MARETU01/godocs/internal/format"
)

func TestCSVProducesValidWorkbook(t *testing.T) {
	dir := t.TempDir()
	source, out := filepath.Join(dir, "input.csv"), filepath.Join(dir, "output.xlsx")
	if err := os.WriteFile(source, []byte("metric,value\ncount,5\nname,中文\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := csvWorkbook(t.Context(), Run{Work: dir, Files: []string{source}, Output: out}); err != nil {
		t.Fatal(err)
	}
	f, err := os.Open(out)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		t.Fatal(err)
	}
	if err = format.Validate(f, "xlsx", info.Size()); err != nil {
		if z, openErr := zip.NewReader(f, info.Size()); openErr == nil {
			if manifest, readErr := z.Open("[Content_Types].xml"); readErr == nil {
				b, _ := io.ReadAll(manifest)
				manifest.Close()
				t.Logf("manifest: %s", b)
			}
		}
		t.Fatal(err)
	}
}
