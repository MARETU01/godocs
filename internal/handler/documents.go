package handler

import (
	"io"
	"mime"
	"net/http"
	"os"
	"path"
	"strings"

	"github.com/MARETU01/godocs/internal/format"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/service"
	"github.com/MARETU01/godocs/internal/storage"
	"github.com/gin-gonic/gin"
)

func (h Handler) List(c *gin.Context) {
	offset, limit, ok := pagination(c)
	if !ok {
		return
	}
	folder := c.Query("folder")
	if !format.ValidFolder(folder) || len(c.Query("q")) > 240 {
		h.fail(c, service.ErrInvalid)
		return
	}
	docs, total := h.Documents.List(service.Query{Folder: folder, Search: c.Query("q"), Format: c.Query("format"), Sort: c.Query("sort"), Recent: c.Query("recent") == "true", Recursive: c.Query("recursive") == "true", Offset: offset, Limit: limit})
	c.JSON(200, gin.H{"items": docs, "total": total})
}

func (h Handler) Document(c *gin.Context) {
	doc, err := h.Documents.Get(c.Param("id"))
	if err != nil {
		h.fail(c, err)
		return
	}
	doc.Versions = nil
	c.JSON(200, doc)
}

type documentName struct {
	Name   string `json:"name"`
	Folder string `json:"folder"`
}

func (h Handler) Create(c *gin.Context) {
	var req struct {
		documentName
		Kind    string `json:"kind"`
		Parents bool   `json:"parents"`
	}
	if !decode(c, &req) {
		return
	}
	var r io.Reader
	switch req.Kind {
	case "file":
		var err error
		r, err = format.Blank(format.Extension(req.Name))
		if err != nil {
			h.fail(c, err)
			return
		}
	case "folder":
		if req.Parents {
			if !format.Name(req.Name) || !format.ValidFolder(req.Folder) {
				h.fail(c, service.ErrInvalid)
				return
			}
			if err := h.Documents.EnsureFolder(c.Request.Context(), path.Join(req.Folder, req.Name)); err != nil {
				h.fail(c, err)
				return
			}
			c.Status(http.StatusNoContent)
			return
		}
	default:
		h.fail(c, service.ErrInvalid)
		return
	}
	doc, err := h.Documents.Create(c.Request.Context(), req.Name, req.Folder, r)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.Header("Location", "/api/v1/documents/"+doc.ID)
	c.JSON(201, doc)
}

func (h Handler) Upload(c *gin.Context) {
	name, folder := c.Query("name"), c.Query("folder")
	if !format.Name(name) || !format.ValidFolder(folder) {
		h.fail(c, service.ErrInvalid)
		return
	}
	if _, ok := format.Lookup(format.Extension(name)); !ok {
		h.fail(c, format.ErrInvalid)
		return
	}
	if c.Request.ContentLength > h.UploadBytes {
		h.fail(c, service.ErrLimit)
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, h.UploadBytes)
	if c.Query("parents") == "true" {
		if err := h.Documents.EnsureFolder(c.Request.Context(), folder); err != nil {
			h.fail(c, err)
			return
		}
	}
	doc, err := h.Documents.Create(c.Request.Context(), name, folder, c.Request.Body)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.Header("Location", "/api/v1/documents/"+doc.ID)
	c.JSON(201, doc)
}

func (h Handler) Move(c *gin.Context) {
	var req documentName
	if !decode(c, &req) {
		return
	}
	doc, err := h.Documents.Move(c.Param("id"), req.Name, req.Folder)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.JSON(200, doc)
}

func (h Handler) Copy(c *gin.Context) {
	var req documentName
	if !decode(c, &req) {
		return
	}
	doc, err := h.Documents.Copy(c.Request.Context(), c.Param("id"), req.Name, req.Folder)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.JSON(201, doc)
}

func (h Handler) Delete(c *gin.Context) {
	remove := h.Documents.Delete
	if c.Query("recursive") == "true" {
		remove = h.Documents.DeleteTree
	}
	if err := remove(c.Param("id")); err != nil {
		h.fail(c, err)
		return
	}
	c.Status(204)
}

func etag(version string) string { return "\"" + version + "\"" }

func base(c *gin.Context) (string, bool) {
	raw := c.GetHeader("If-Match")
	if raw == "" {
		Error(c, 428, "precondition", "If-Match is required.")
		return "", false
	}
	if len(raw) != 34 || raw[0] != '"' || raw[33] != '"' || !storage.ValidID(raw[1:33]) {
		Error(c, 400, "invalid", "Invalid If-Match version.")
		return "", false
	}
	return raw[1:33], true
}

func (h Handler) Save(c *gin.Context) {
	version, ok := base(c)
	if !ok {
		return
	}
	kind, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || kind != "text/plain" {
		Error(c, 415, "format", "Expected text/plain.")
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, service.MaxTextBytes)
	doc, err := h.Documents.Save(c.Request.Context(), c.Param("id"), version, "edit", c.Request.Body, true)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.Header("ETag", etag(doc.Version.ID))
	c.JSON(200, doc)
}

func (h Handler) SaveOffice(c *gin.Context) {
	version, ok := base(c)
	if !ok {
		return
	}
	id := c.Param("id")
	doc, err := h.Documents.Get(id)
	if err != nil {
		h.fail(c, err)
		return
	}
	entry, ok := format.Lookup(doc.Format)
	kind, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if !ok || entry.Edit != "office" || err != nil || kind != entry.MIME {
		Error(c, 415, "format", "Expected Office content matching the current document format.")
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, h.UploadBytes)
	doc, err = h.Documents.Save(c.Request.Context(), id, version, "office", c.Request.Body, false)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.Header("ETag", etag(doc.Version.ID))
	c.JSON(200, doc)
}

func (h Handler) Versions(c *gin.Context) {
	doc, err := h.Documents.Get(c.Param("id"))
	if err != nil {
		h.fail(c, err)
		return
	}
	c.JSON(200, doc.Versions)
}

func (h Handler) Restore(c *gin.Context) {
	version, ok := base(c)
	if !ok {
		return
	}
	doc, err := h.Documents.Restore(c.Request.Context(), c.Param("id"), c.Param("version"), version)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.Header("ETag", etag(doc.Version.ID))
	c.JSON(200, doc)
}

func (h Handler) MarkOpened(c *gin.Context) {
	if err := h.Documents.MarkOpened(c.Param("id")); err != nil {
		h.fail(c, err)
		return
	}
	c.Status(204)
}

func (h Handler) Preview(c *gin.Context)  { h.serveDocument(c, true, false) }
func (h Handler) Text(c *gin.Context)     { h.serveDocument(c, true, true) }
func (h Handler) Download(c *gin.Context) { h.serveDocument(c, false, false) }

func (h Handler) serveDocument(c *gin.Context, inline, textOnly bool) {
	doc, v, f, err := h.Documents.Open(c.Param("id"), c.Param("version"))
	if err != nil {
		h.fail(c, err)
		return
	}
	defer f.Close()
	entry, _ := format.Lookup(doc.Format)
	mimeType := entry.MIME
	if inline {
		if entry.Preview == "" || textOnly && entry.Preview != "text" && entry.Preview != "markdown" {
			h.fail(c, format.ErrInvalid)
			return
		}
		if entry.Preview == "text" || entry.Preview == "markdown" {
			if v.Size > service.MaxTextBytes {
				h.fail(c, service.ErrLimit)
				return
			}
			mimeType = "text/plain; charset=utf-8"
		}
	}
	sendFile(c, f, doc.Name, mimeType, v, inline)
}

func sendFile(c *gin.Context, f *os.File, name, kind string, v model.Version, inline bool) {
	placement := "attachment"
	if inline {
		placement = "inline"
	}
	c.Header("Content-Type", kind)
	c.Header("Content-Disposition", mime.FormatMediaType(placement, map[string]string{"filename": name}))
	c.Header("ETag", etag(v.ID))
	c.Header("Content-Security-Policy", "default-src 'none'; sandbox")
	http.ServeContent(c.Writer, c.Request, path.Base(name), v.Created, f)
}

func taskMIME(name string) string {
	ext := format.Extension(name)
	if ext == "zip" {
		return "application/zip"
	}
	if entry, ok := format.Lookup(ext); ok {
		return entry.MIME
	}
	return "application/octet-stream"
}

func (h Handler) FormatForRoute(route, operation string) bool {
	if route == "/pdf" {
		return strings.HasPrefix(operation, "pdf-") || operation == "images-pdf"
	}
	if route == "/ocr" {
		return operation == "pdf-ocr" || strings.HasPrefix(operation, "image-")
	}
	return true
}
