package engine

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/xuri/excelize/v2"
	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
	"golang.org/x/net/html"
)

const maxText = 4 << 20
const MaxOutput int64 = 256 << 20

func readLimited(file string, limit int64) ([]byte, error) {
	f, err := os.Open(file)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, limit+1))
	if int64(len(b)) > limit {
		return nil, ErrOutputLimit
	}
	return b, err
}

func safeHTML(raw []byte) ([]byte, error) {
	parsed, err := html.Parse(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	allowed := strings.Fields("html head body title p div span h1 h2 h3 h4 h5 h6 ul ol li dl dt dd pre code blockquote table thead tbody tfoot caption tr th td strong em b i s del u sub sup br hr a")
	var out bytes.Buffer
	out.WriteString("<!doctype html>")
	var visit func(*html.Node)
	visit = func(n *html.Node) {
		if n.Type == html.TextNode {
			out.WriteString(html.EscapeString(n.Data))
			return
		}
		if n.Type == html.ElementNode {
			switch n.Data {
			case "script", "style", "iframe", "object", "svg", "math", "template", "noscript", "link", "form":
				return
			}
		}
		keep := false
		for _, name := range allowed {
			if n.Namespace == "" && n.Type == html.ElementNode && name == n.Data {
				keep = true
				break
			}
		}
		if keep {
			fmt.Fprintf(&out, "<%s>", n.Data)
			if n.Data == "head" {
				out.WriteString("<meta charset=utf-8>")
			}
		}
		for child := n.FirstChild; child != nil; child = child.NextSibling {
			visit(child)
		}
		if keep && n.Data != "br" && n.Data != "hr" {
			fmt.Fprintf(&out, "</%s>", n.Data)
		}
	}
	visit(parsed)
	return out.Bytes(), nil
}

func markdownHTML(ctx context.Context, r Run) error {
	b, err := readLimited(r.Files[0], maxText)
	if err != nil {
		return err
	}
	if err = ctx.Err(); err != nil {
		return err
	}
	var out bytes.Buffer
	md := goldmark.New(goldmark.WithExtensions(extension.GFM))
	if err = md.Convert(b, &out); err != nil {
		return err
	}
	safe, err := safeHTML(out.Bytes())
	if err != nil {
		return err
	}
	return os.WriteFile(r.Output, safe, 0600)
}

func csvWorkbook(ctx context.Context, r Run) error {
	f, err := os.Open(r.Files[0])
	if err != nil {
		return err
	}
	defer f.Close()
	csvReader := csv.NewReader(io.LimitReader(f, 32<<20+1))
	if strings.HasSuffix(r.Files[0], ".tsv") {
		csvReader.Comma = '\t'
	}
	csvReader.FieldsPerRecord = -1
	book := excelize.NewFile()
	defer book.Close()
	sheet := book.GetSheetName(0)
	w, err := book.NewStreamWriter(sheet)
	if err != nil {
		return err
	}
	cells := 0
	for row := 1; ; row++ {
		if err := ctx.Err(); err != nil {
			return err
		}
		values, err := csvReader.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return err
		}
		cells += len(values)
		if row > 200000 || len(values) > 16384 || cells > 1_000_000 || csvReader.InputOffset() > 32<<20 {
			return ErrOutputLimit
		}
		items := make([]any, len(values))
		for i, value := range values {
			if len(value) > 32767 {
				return ErrOutputLimit
			}
			items[i] = value
		}
		if err := w.SetRow("A"+strconv.Itoa(row), items); err != nil {
			return err
		}
	}
	if err := w.Flush(); err != nil {
		return err
	}
	return book.SaveAs(r.Output)
}

func workbookCSV(ctx context.Context, r Run) error {
	book, err := excelize.OpenFile(r.Files[0], excelize.Options{UnzipSizeLimit: 256 << 20, UnzipXMLSizeLimit: 16 << 20, TmpDir: r.Work})
	if err != nil {
		return err
	}
	defer book.Close()
	rows, err := book.Rows(book.GetSheetName(0))
	if err != nil {
		return err
	}
	defer rows.Close()
	file, err := os.Create(r.Output)
	if err != nil {
		return err
	}
	defer file.Close()
	w := csv.NewWriter(file)
	size := 0
	for rows.Next() {
		if err := ctx.Err(); err != nil {
			return err
		}
		values, err := rows.Columns(excelize.Options{RawCellValue: true})
		if err != nil {
			return err
		}
		for i, value := range values {
			size += len(value) + 3
			if size > 32<<20 {
				return ErrOutputLimit
			}
			// Prevent CSV readers from interpreting untrusted strings as formulas.
			trim := strings.TrimLeft(value, " \r\n\t")
			if trim != "" && strings.ContainsRune("=+-@", rune(trim[0])) {
				if _, err := strconv.ParseFloat(trim, 64); err != nil {
					values[i] = "'" + value
				}
			}
		}
		if err := w.Write(values); err != nil {
			return err
		}
	}
	w.Flush()
	return errors.Join(rows.Error(), w.Error(), file.Sync())
}

type ArchiveEntry struct{ Name, Path string }

func Archive(ctx context.Context, output string, entries []ArchiveEntry) error {
	if len(entries) == 0 {
		return ErrProcessing
	}
	f, err := os.OpenFile(output, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer f.Close()
	z := zip.NewWriter(f)
	defer z.Close()
	var total int64
	for _, entry := range entries {
		if err := ctx.Err(); err != nil {
			return err
		}
		in, err := os.Open(entry.Path)
		if err != nil {
			return err
		}
		info, err := in.Stat()
		if err != nil || !info.Mode().IsRegular() {
			in.Close()
			return ErrProcessing
		}
		total += info.Size()
		if total > MaxOutput {
			in.Close()
			return ErrOutputLimit
		}
		w, err := z.Create(entry.Name)
		if err == nil {
			_, err = io.Copy(w, in)
		}
		in.Close()
		if err != nil {
			return err
		}
	}
	return z.Close()
}

func archivePaths(ctx context.Context, output string, files []string) error {
	entries := make([]ArchiveEntry, 0, len(files))
	for _, file := range files {
		entries = append(entries, ArchiveEntry{filepath.Base(file), file})
	}
	return Archive(ctx, output, entries)
}
