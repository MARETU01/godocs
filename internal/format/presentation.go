package format

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"fmt"
	"io"
	"net/url"
	"path"
	"strings"
)

type presentationCharts struct {
	workbooks map[string]bool
	parts     map[string]bool
}

func (c presentationCharts) recordChart(name, kind string, element xml.StartElement, parts map[string]*zip.File) {
	if len(c.workbooks) == 0 || element.Name.Local != "Override" ||
		element.Name.Space != "http://schemas.openxmlformats.org/package/2006/content-types" || !strings.HasPrefix(name, "/") {
		return
	}
	part := strings.ToLower(strings.TrimPrefix(name, "/"))
	if parts[part] != nil && path.Dir(part) == "ppt/charts" && path.Ext(part) == ".xml" &&
		(kind == "application/vnd.openxmlformats-officedocument.drawingml.chart+xml" ||
			kind == "application/vnd.ms-office.chartex+xml") {
		c.parts[part] = true
	}
}

func (c presentationCharts) checkRelationship(rels string, element xml.StartElement, mode, kind, target string) bool {
	if len(c.workbooks) == 0 || !strings.HasSuffix(rels, ".rels") || element.Name.Local != "Relationship" {
		return true
	}
	if strings.HasSuffix(strings.ToLower(kind), "/oleobject") {
		return false
	}
	u, err := url.Parse(target)
	if err != nil {
		return false
	}
	dir := path.Dir(path.Dir(rels))
	targetPath := strings.ReplaceAll(u.Path, "\\", "/")
	part := path.Join(dir, targetPath)
	if strings.HasPrefix(targetPath, "/") {
		part = strings.TrimPrefix(path.Clean(targetPath), "/")
	}
	key := strings.ToLower(part)
	if _, embedded := c.workbooks[key]; !embedded {
		return true
	}
	source := path.Join(dir, strings.TrimSuffix(path.Base(rels), ".rels"))
	if !c.parts[source] || path.Base(path.Dir(rels)) != "_rels" ||
		element.Name.Space != "http://schemas.openxmlformats.org/package/2006/relationships" ||
		kind != "http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" &&
			kind != "http://purl.oclc.org/ooxml/officeDocument/relationships/package" ||
		(mode != "" && mode != "Internal") ||
		u.Scheme != "" || u.Host != "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" ||
		strings.ContainsRune(u.Path, '\\') {
		return false
	}
	c.workbooks[key] = true
	return true
}

func (c presentationCharts) validateWorkbooks(parts map[string]*zip.File, usage *packageUsage) error {
	xlsx, _ := Lookup("xlsx")
	for key, chartWorkbook := range c.workbooks {
		if !chartWorkbook {
			return fmt.Errorf("%w: unreferenced chart workbook", ErrInvalid)
		}
		part := parts[key]
		r, err := part.Open()
		if err != nil {
			return fmt.Errorf("%w: unreadable chart workbook", ErrInvalid)
		}
		data, err := io.ReadAll(io.LimitReader(r, int64(part.UncompressedSize64)+1))
		r.Close()
		if err != nil || uint64(len(data)) != part.UncompressedSize64 {
			return fmt.Errorf("%w: invalid chart workbook", ErrInvalid)
		}
		// Count nested parts and expansion against the presentation's original limits.
		if err := validateZip(bytes.NewReader(data), xlsx, int64(len(data)), usage); err != nil {
			return fmt.Errorf("invalid chart workbook: %w", err)
		}
	}
	return nil
}
