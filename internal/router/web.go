package router

import (
	"io"
	"io/fs"
	"mime"
	"net/http"
	"path"
	"strconv"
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
		editorEntry := (strings.HasPrefix(name, "office-editor/") || strings.HasPrefix(name, "editor/")) && strings.Count(name, "/") == 1
		appEntry := editorEntry || name == "" || name == "index.html" || name == "documents" || name == "convert" || name == "pdf" || name == "ocr" || name == "tasks" || name == "settings"
		officeAsset := strings.HasPrefix(name, "assets/zetaoffice-")
		if appEntry {
			name = "index.html"
		}
		if !fs.ValidPath(name) || name == "." {
			c.Status(404)
			return
		}
		engineAsset := strings.HasPrefix(name, "assets/libreoffice-wasm-")
		filename := path.Base(name)
		engineFrame := engineAsset && strings.Count(name, "/") == 2 && filename == "engine.html"
		officeFrame := officeAsset && strings.Count(name, "/") == 2 && filename == "index.html"
		if appEntry || officeAsset || engineFrame {
			c.Header("Cross-Origin-Opener-Policy", "same-origin")
			c.Header("Cross-Origin-Embedder-Policy", "require-corp")
			c.Header("Cross-Origin-Resource-Policy", "same-origin")
		}
		compressed := engineAsset && path.Base(path.Dir(name)) == "bin" && strings.Count(name, "/") == 3 &&
			(filename == "soffice.wasm" || filename == "soffice.js" || filename == "soffice.data" || filename == "soffice.data.js.metadata")
		stored := name
		encoding := ""
		if compressed {
			stored += ".gz"
			encoding = "gzip"
		}
		if officeAsset && strings.Count(name, "/") == 2 && (filename == "soffice.wasm" || filename == "soffice.data" || filename == "NotoSansCJKsc-Regular.otf") {
			stored += ".br"
			encoding = "br"
		}
		file, err := assets.Open(stored)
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
		case ".html":
			c.Header("Content-Type", "text/html; charset=utf-8")
			if engineFrame {
				c.Header("X-Frame-Options", "SAMEORIGIN")
				c.Header("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; frame-src 'self' about:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'")
			}
			if officeFrame {
				c.Header("X-Frame-Options", "SAMEORIGIN")
				c.Header("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'")
			}
		case ".js", ".mjs":
			c.Header("Content-Type", "text/javascript; charset=utf-8")
			// A same-origin worker gets its policy from its own response.
			c.Header("Cross-Origin-Embedder-Policy", "require-corp")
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
		if engineFrame || officeFrame || (engineAsset || officeAsset) && strings.HasSuffix(filename, ".js") || officeAsset && filename == "editor.css" {
			// GoDocs can update the adapter or glue without changing the upstream binaries.
			c.Header("Cache-Control", "no-cache")
		}
		if encoding != "" {
			c.Header("Content-Encoding", encoding)
			c.Header("Content-Length", strconv.FormatInt(info.Size(), 10))
			c.Status(http.StatusOK)
			if request.Method == http.MethodGet {
				_, _ = io.Copy(c.Writer, file)
			}
			return
		}
		http.ServeContent(c.Writer, request, path.Base(name), time.Time{}, reader)
	}
}
