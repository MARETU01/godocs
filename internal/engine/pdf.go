package engine

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"

	"github.com/MARETU01/godocs/internal/storage"
	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/types"
)

func InitPDF() { api.DisableConfigDir() }

func pdfPageCount(ctx context.Context, path string) (int, error) { return api.PageCountFile(ctx, path) }

func pdfConfiguration() *model.Configuration {
	c := model.NewDefaultConfiguration()
	c.Limits.MaxInputBytes = MaxOutput
	c.Limits.MaxDecodeBytes = 64 << 20
	c.Limits.MaxStreamBytes = 64 << 20
	c.Limits.MaxImagePixels = 40_000_000
	c.Limits.MaxObjectCount = 250000
	return c
}

func ValidatePDF(ctx context.Context, file, password string) error {
	c := pdfConfiguration()
	c.UserPW = password
	c.OwnerPW = password
	return api.ValidateFile(ctx, file, c, nil)
}

func pdfTool(ctx context.Context, r Run) error {
	c := pdfConfiguration()
	src, out := r.Files[0], r.Output
	pages := []string(nil)
	if r.Request.Pages != "" {
		pages = strings.Split(r.Request.Pages, ",")
	}
	switch r.Request.Operation {
	case "pdf-merge":
		return api.MergeCreateFile(ctx, r.Files, out, false, c)
	case "images-pdf":
		return api.ImportImagesFile(ctx, r.Files, out, nil, c)
	case "pdf-split":
		count, err := api.PageCountFile(ctx, src)
		if err != nil {
			return err
		}
		if count > 160 {
			return ErrOutputLimit
		}
		dir, err := os.MkdirTemp(r.Work, "split-")
		if err != nil {
			return err
		}
		if err = api.SplitFile(ctx, src, dir, 1, c); err != nil {
			return err
		}
		files, err := filepath.Glob(filepath.Join(dir, "*.pdf"))
		if err != nil {
			return err
		}
		for _, file := range files {
			if err = api.ValidateFile(ctx, file, c, nil); err != nil {
				return err
			}
		}
		return archivePaths(ctx, out, files)
	case "pdf-compress":
		return api.OptimizeFile(ctx, src, out, c, nil)
	case "pdf-extract":
		return api.TrimFile(ctx, src, out, pages, c)
	case "pdf-delete":
		return api.RemovePagesFile(ctx, src, out, pages, c)
	case "pdf-rotate":
		return api.RotateFile(ctx, src, out, r.Request.Rotation, pages, c)
	case "pdf-reorder":
		return api.CollectFile(ctx, src, out, pages, c)
	case "pdf-watermark":
		return api.AddTextWatermarksFile(ctx, src, out, pages, true, r.Request.Text, "pos:c, rot:35, op:0.25, scale:0.45 rel", c)
	case "pdf-page-numbers":
		count, err := api.PageCountFile(ctx, src)
		if err != nil {
			return err
		}
		if count > 500 {
			return ErrOutputLimit
		}
		stamps := make(map[int]*model.Watermark, count)
		for page := 1; page <= count; page++ {
			wm, err := api.TextWatermark(ctx, strconv.Itoa(page), "pos:bc, off:0 16, scale:1 abs, points:10, rot:0", true, false, types.POINTS, c)
			if err != nil {
				return err
			}
			stamps[page] = wm
		}
		return api.AddWatermarksMapFile(ctx, src, out, stamps, c)
	case "pdf-encrypt":
		c = model.NewAESConfiguration(r.Request.Password, storage.ID(), 256)
		return api.EncryptFile(ctx, src, out, c)
	case "pdf-decrypt":
		c.UserPW, c.OwnerPW = r.Request.Password, r.Request.Password
		return api.DecryptFile(ctx, src, out, c)
	case "pdf-metadata":
		f, err := os.Open(src)
		if err != nil {
			return err
		}
		defer f.Close()
		values, err := api.Properties(ctx, f, c)
		if err != nil {
			return err
		}
		var result strings.Builder
		for _, key := range slices.Sorted(maps.Keys(values)) {
			fmt.Fprintf(&result, "%s: %s\n", key, values[key])
		}
		return os.WriteFile(out, []byte(result.String()), 0600)
	case "pdf-set-metadata":
		return api.AddPropertiesFile(ctx, src, out, map[string]string{"Title": r.Request.Text}, c)
	}
	return errors.New("unknown PDF tool")
}
