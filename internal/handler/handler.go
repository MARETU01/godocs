package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log/slog"
	"mime"
	"net/http"
	"strconv"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/engine"
	"github.com/MARETU01/godocs/internal/engine/onlyoffice"
	"github.com/MARETU01/godocs/internal/format"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/service"
	"github.com/gin-gonic/gin"
)

type Handler struct {
	Documents   *service.Documents
	Tasks       *service.Tasks
	Registry    *engine.Registry
	Office      *onlyoffice.Provider
	UploadBytes int64
	Log         *slog.Logger
	Settings    config.Status
}

func Error(c *gin.Context, status int, code, message string) {
	c.AbortWithStatusJSON(status, gin.H{"code": code, "message": message, "requestId": c.GetString("requestId")})
}

func (h Handler) fail(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrNotFound), errors.Is(err, fs.ErrNotExist):
		Error(c, 404, "notFound", "Resource not found.")
	case errors.Is(err, service.ErrConflict):
		Error(c, 409, "conflict", "The resource changed or the name already exists.")
	case errors.Is(err, service.ErrLimit):
		Error(c, 413, "limit", "The resource limit was exceeded.")
	case errors.Is(err, service.ErrBusy):
		Error(c, 429, "busy", "The workspace is busy. Try again shortly.")
	case errors.Is(err, service.ErrUnavailable), errors.Is(err, engine.ErrUnavailable):
		Error(c, 503, "unavailable", "The required engine is unavailable.")
	case errors.Is(err, format.ErrInvalid):
		Error(c, 415, "format", "The file does not match a supported format.")
	case errors.Is(err, service.ErrInvalid), errors.Is(err, engine.ErrOptions):
		Error(c, 400, "invalid", "The request is invalid.")
	case errors.Is(err, onlyoffice.ErrToken):
		Error(c, 403, "forbidden", "The editor session is invalid or expired.")
	default:
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			Error(c, 413, "limit", "The request is too large.")
			return
		}
		h.Log.Error("request failed", "request_id", c.GetString("requestId"), "route", c.FullPath(), "type", fmt.Sprintf("%T", err))
		Error(c, 500, "internal", "The service could not complete the request.")
	}
}

func decode(c *gin.Context, value any) bool {
	kind, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || kind != "application/json" {
		Error(c, 415, "format", "Expected application/json.")
		return false
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 32<<10)
	d := json.NewDecoder(c.Request.Body)
	d.DisallowUnknownFields()
	if err = d.Decode(value); err == nil {
		if err = d.Decode(new(any)); errors.Is(err, io.EOF) {
			return true
		}
	}
	var maxErr *http.MaxBytesError
	if errors.As(err, &maxErr) {
		Error(c, 413, "limit", "The request is too large.")
		return false
	}
	Error(c, 400, "invalid", "Invalid JSON request.")
	return false
}

func pagination(c *gin.Context) (int, int, bool) {
	offset, err := strconv.Atoi(c.DefaultQuery("offset", "0"))
	if err != nil || offset < 0 {
		Error(c, 400, "invalid", "Invalid pagination.")
		return 0, 0, false
	}
	limit, err := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if err != nil || limit < 1 || limit > 100 {
		Error(c, 400, "invalid", "Invalid pagination.")
		return 0, 0, false
	}
	return offset, limit, true
}

func (h Handler) Capabilities(c *gin.Context) {
	office := h.Office.Available(c.Request.Context())
	editor := model.Provider{ID: "onlyoffice", Engine: "ONLYOFFICE Docs", Target: "external-service", Available: office}
	if !office {
		editor.Unavailable = "engineRequired"
		if h.Office != nil {
			editor.Unavailable = "serviceUnavailable"
		}
	}
	c.JSON(200, gin.H{"formats": format.List(), "operations": h.Registry.Operations(), "ocrLanguages": h.Registry.Languages(), "office": office, "editorProvider": editor, "uploadBytes": h.UploadBytes, "maxTextBytes": service.MaxTextBytes, "runtime": h.Settings})
}
