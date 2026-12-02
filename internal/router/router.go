package router

import (
	"io/fs"
	"log/slog"
	"strings"
	"time"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/handler"
	"github.com/MARETU01/godocs/internal/storage"
	"github.com/gin-gonic/gin"
)

func Setup(h handler.Handler, settings config.Settings, assets fs.FS) *gin.Engine {
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	_ = r.SetTrustedProxies(nil)
	r.RedirectTrailingSlash = false
	r.RedirectFixedPath = false
	origin, _ := config.Origin(settings.PublicOrigin)
	access := makeAuth(settings.Password, origin)
	policy := "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; img-src 'self' blob: data:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-src 'self'; connect-src 'self'"
	if office := h.Office.Origin(); office != "" {
		for _, directive := range []string{"script-src", "frame-src", "connect-src"} {
			policy = strings.Replace(policy, directive+" 'self'", directive+" 'self' "+office, 1)
		}
	}
	r.Use(func(c *gin.Context) {
		now := time.Now()
		id := storage.ID()
		c.Set("requestId", id)
		c.Header("X-Request-ID", id)
		c.Header("Cache-Control", "no-store")
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "DENY")
		c.Header("Referrer-Policy", "no-referrer")
		c.Header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		c.Header("Content-Security-Policy", policy)
		if c.Request.TLS != nil || origin != nil && origin.Scheme == "https" {
			c.Header("Strict-Transport-Security", "max-age=31536000")
		}
		c.Next()
		h.Log.LogAttrs(c.Request.Context(), slog.LevelDebug, "request", slog.String("request_id", id), slog.String("method", c.Request.Method), slog.String("route", c.FullPath()), slog.Int("status", c.Writer.Status()), slog.Duration("duration", time.Since(now)))
	})
	r.Use(gin.CustomRecoveryWithWriter(nil, func(c *gin.Context, _ any) {
		h.Log.Error("request panic", "request_id", c.GetString("requestId"), "route", c.FullPath())
		handler.Error(c, 500, "internal", "The service could not complete the request.")
	}))
	api := r.Group("/api/v1")
	api.GET("/health", func(c *gin.Context) { c.JSON(200, gin.H{"status": "ok"}) })
	api.GET("/auth", access.status)
	api.POST("/auth/login", access.sameOrigin, access.login)
	api.POST("/auth/logout", access.sameOrigin, access.logout)
	callbacks := make(chan struct{}, 8)
	admit := func(slots chan struct{}) gin.HandlerFunc {
		return func(c *gin.Context) {
			select {
			case slots <- struct{}{}:
				defer func() { <-slots }()
				c.Next()
			default:
				handler.Error(c, 429, "busy", "The workspace is busy.")
			}
		}
	}
	api.GET("/editors/onlyoffice/files/:session", admit(callbacks), h.EditorFile)
	api.HEAD("/editors/onlyoffice/files/:session", admit(callbacks), h.EditorFile)
	api.POST("/editors/onlyoffice/callback/:session", admit(callbacks), h.OfficeCallback)
	p := api.Group("", access.require, access.sameOrigin)
	p.GET("/tasks/:id/events", admit(make(chan struct{}, 64)), h.Events)
	p.Use(admit(make(chan struct{}, 64)))
	p.GET("/capabilities", h.Capabilities)
	p.GET("/settings", h.Capabilities)
	p.GET("/documents", h.List)
	p.POST("/documents", h.Create)
	p.GET("/documents/:id", h.Document)
	p.PATCH("/documents/:id", h.Move)
	p.POST("/documents/:id/copy", h.Copy)
	p.POST("/documents/:id/opened", h.MarkOpened)
	p.DELETE("/documents/:id", h.Delete)
	p.GET("/documents/:id/content", h.Text)
	p.PUT("/documents/:id/content", h.Save)
	p.GET("/documents/:id/preview", h.Preview)
	p.HEAD("/documents/:id/preview", h.Preview)
	p.GET("/documents/:id/download", h.Download)
	p.HEAD("/documents/:id/download", h.Download)
	p.GET("/documents/:id/versions", h.Versions)
	p.GET("/documents/:id/versions/:version/download", h.Download)
	p.POST("/documents/:id/versions/:version/restore", h.Restore)
	p.POST("/uploads", h.Upload)
	p.POST("/editors/sessions", h.EditorSession)
	p.POST("/conversions", h.Submit)
	p.POST("/pdf", h.Submit)
	p.POST("/ocr", h.Submit)
	p.GET("/tasks", h.ListTasks)
	p.GET("/tasks/:id", h.Task)
	p.GET("/tasks/:id/result", h.Result)
	p.HEAD("/tasks/:id/result", h.Result)
	p.POST("/tasks/:id/cancel", h.Cancel)
	p.POST("/tasks/:id/retry", h.Retry)
	r.NoRoute(web(assets))
	return r
}
