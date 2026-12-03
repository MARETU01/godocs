package router

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/MARETU01/godocs/internal/handler"
	"github.com/MARETU01/godocs/internal/storage"
	"github.com/gin-gonic/gin"
)

const cookieName = "godocs_session"
const sessionTTL = 8 * time.Hour

type attempts struct {
	count   int
	expires time.Time
}

type auth struct {
	enabled  bool
	hash     [32]byte
	origin   workspaceOrigin
	mu       sync.Mutex
	sessions map[string]time.Time
	attempts map[string]attempts
	global   attempts
}

func makeAuth(password string, origin workspaceOrigin) *auth {
	return &auth{enabled: password != "", hash: sha256.Sum256([]byte(password)), origin: origin, sessions: map[string]time.Time{}, attempts: map[string]attempts{}}
}

func (a *auth) valid(c *gin.Context) bool {
	if !a.enabled {
		return true
	}
	token, err := c.Cookie(cookieName)
	if err != nil || !storage.ValidID(token) {
		return false
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.sessions[token].After(time.Now())
}
func (a *auth) status(c *gin.Context) {
	c.JSON(200, gin.H{"required": a.enabled, "authenticated": a.valid(c)})
}
func (a *auth) require(c *gin.Context) {
	if !a.valid(c) {
		handler.Error(c, 401, "unauthorized", "Sign in to access this workspace.")
	}
}
func (a *auth) sameOrigin(c *gin.Context) {
	switch c.Request.Method {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		return
	}
	origin := c.GetHeader("Origin")
	if c.GetHeader("Sec-Fetch-Site") == "cross-site" || origin == "null" {
		handler.Error(c, 403, "forbidden", "Cross-origin request blocked.")
		return
	}
	if origin == "" {
		return
	}
	if !matchesOrigin(origin, a.origin.forRequest(c.Request)) {
		handler.Error(c, 403, "forbidden", "Cross-origin request blocked.")
	}
}
func (a *auth) login(c *gin.Context) {
	if !a.enabled {
		a.status(c)
		return
	}
	if !strings.HasPrefix(c.GetHeader("Content-Type"), "application/json") {
		handler.Error(c, 415, "format", "Expected application/json.")
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 2048)
	var req struct {
		Password string `json:"password"`
	}
	d := json.NewDecoder(c.Request.Body)
	d.DisallowUnknownFields()
	if d.Decode(&req) != nil || d.Decode(new(any)) != io.EOF || len(req.Password) > 512 {
		handler.Error(c, 400, "invalid", "Invalid sign-in request.")
		return
	}
	host, _, err := net.SplitHostPort(c.Request.RemoteAddr)
	if err != nil {
		host = c.Request.RemoteAddr
	}
	now := time.Now()
	a.mu.Lock()
	defer a.mu.Unlock()
	for key, v := range a.attempts {
		if v.expires.Before(now) {
			delete(a.attempts, key)
		}
	}
	v := a.attempts[host]
	if a.global.expires.Before(now) {
		a.global = attempts{expires: now.Add(time.Minute)}
	}
	if v.count >= 10 || a.global.count >= 120 || len(a.attempts) >= 512 {
		c.Header("Retry-After", "60")
		handler.Error(c, 429, "busy", "Too many sign-in attempts.")
		return
	}
	if v.expires.IsZero() {
		v.expires = now.Add(time.Minute)
	}
	v.count++
	a.attempts[host] = v
	a.global.count++
	value := sha256.Sum256([]byte(req.Password))
	if subtle.ConstantTimeCompare(a.hash[:], value[:]) != 1 {
		handler.Error(c, 401, "unauthorized", "The workspace password is incorrect.")
		return
	}
	delete(a.attempts, host)
	if previous, err := c.Cookie(cookieName); err == nil {
		delete(a.sessions, previous)
	}
	for token, exp := range a.sessions {
		if exp.Before(now) {
			delete(a.sessions, token)
		}
	}
	if len(a.sessions) >= 128 {
		handler.Error(c, 429, "busy", "Too many active sessions.")
		return
	}
	id := storage.ID()
	a.sessions[id] = now.Add(sessionTTL)
	a.cookie(c, id, int(sessionTTL.Seconds()))
	c.JSON(200, gin.H{"required": true, "authenticated": true})
}
func (a *auth) cookie(c *gin.Context, id string, age int) {
	origin := a.origin.forRequest(c.Request)
	http.SetCookie(c.Writer, &http.Cookie{Name: cookieName, Value: id, Path: "/", HttpOnly: true, Secure: c.Request.TLS != nil || origin != nil && origin.Scheme == "https", SameSite: http.SameSiteStrictMode, MaxAge: age})
}
func (a *auth) logout(c *gin.Context) {
	if id, err := c.Cookie(cookieName); err == nil {
		a.mu.Lock()
		delete(a.sessions, id)
		a.mu.Unlock()
	}
	a.cookie(c, "", -1)
	c.Status(204)
}
