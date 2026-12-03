package router

import (
	"io"
	"io/fs"
	"mime"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/MARETU01/godocs/internal/handler"
	"github.com/gin-gonic/gin"
)

func web(assets fs.FS) gin.HandlerFunc {
	return func(c *gin.Context) {
		request := c.Request
		name := strings.TrimPrefix(request.URL.Path, "/")
		if name == "api" || strings.HasPrefix(name, "api/") {
			handler.Error(c, 404, "notFound", "API route not found.")
			return
		}
		if assets == nil || request.Method != http.MethodGet && request.Method != http.MethodHead {
			c.Status(404)
			return
		}
		if name == "" || name == "documents" || name == "convert" || name == "pdf" || name == "ocr" || name == "tasks" || name == "settings" || strings.HasPrefix(name, "editor/") && !strings.Contains(strings.TrimPrefix(name, "editor/"), "/") {
			name = "index.html"
		}
		if !fs.ValidPath(name) || name == "." {
			c.Status(404)
			return
		}
		file, err := assets.Open(name)
		if err != nil {
			c.Status(404)
			return
		}
		defer file.Close()
		info, err := file.Stat()
		reader, seekable := file.(io.ReadSeeker)
		if err != nil || !info.Mode().IsRegular() || !seekable {
			c.Status(404)
			return
		}
		switch path.Ext(name) {
		case ".js", ".mjs":
			c.Header("Content-Type", "text/javascript; charset=utf-8")
			// A same-origin worker gets its policy from its own response.
			c.Header("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'")
		case ".wasm":
			c.Header("Content-Type", "application/wasm")
		default:
			if kind := mime.TypeByExtension(path.Ext(name)); kind != "" {
				c.Header("Content-Type", kind)
			}
		}
		if strings.HasPrefix(name, "assets/") {
			c.Header("Cache-Control", "public, max-age=31536000, immutable")
		}
		http.ServeContent(c.Writer, request, path.Base(name), time.Time{}, reader)
	}
}
