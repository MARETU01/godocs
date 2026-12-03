package onlyoffice

import (
	"errors"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"path"
	"regexp"
	"strings"

	"github.com/MARETU01/godocs/internal/storage"
)

// DocumentServer adds a version-and-build prefix to resources and socket URLs.
var docsBuild = regexp.MustCompile(`^/[0-9]+\.[0-9]+\.[0-9]+[.-][0-9A-Za-z_]+/`)

func browserRoute(name, method string) bool {
	if prefix := docsBuild.FindString(name); prefix != "" {
		name = name[len(prefix)-1:]
	}
	read := method == http.MethodGet || method == http.MethodHead
	if read {
		switch name {
		case "/baseurl", "/plugins.json", "/themes.json", "/meta/formats", "/document_editor_service_worker.js":
			return true
		}
	}
	for _, dir := range []string{"/web-apps/", "/sdkjs/", "/sdkjs-plugins/", "/fonts/", "/dictionaries/", "/cache/files/"} {
		if read && strings.HasPrefix(name, dir) {
			return true
		}
	}
	if strings.HasPrefix(name, "/doc/") {
		key, route, _ := strings.Cut(strings.TrimPrefix(name, "/doc/"), "/")
		return storage.ValidID(key) && (read || method == http.MethodPost) &&
			(strings.HasPrefix(route, "c/") || strings.HasPrefix(route, "socket.io/") || route == "c" || route == "downloadas" || route == "savefile" || route == "printfile" || route == "upload")
	}
	if method == http.MethodPost || read {
		for _, route := range []string{"/upload/", "/uploadold/", "/downloadas/", "/downloadfile/", "/savefile/", "/printfile/"} {
			if strings.HasPrefix(name, route) {
				key, _, _ := strings.Cut(strings.TrimPrefix(name, route), "/")
				return storage.ValidID(key)
			}
		}
	}
	return false
}

func (p *Provider) BrowserProxy(origin *url.URL) http.Handler {
	proxy := &httputil.ReverseProxy{
		Transport: p.client.Transport,
		ErrorLog:  log.New(io.Discard, "", 0),
		ErrorHandler: func(w http.ResponseWriter, _ *http.Request, _ error) {
			http.Error(w, "Office service unavailable", http.StatusBadGateway)
		},
		Rewrite: func(r *httputil.ProxyRequest) {
			r.SetURL(p.internal)
			r.Out.URL.Path = strings.TrimPrefix(r.In.URL.Path, ProxyPrefix)
			r.Out.URL.RawPath = ""
			for name := range r.Out.Header {
				key := strings.ToLower(name)
				if strings.HasPrefix(key, "x-forwarded-") || strings.HasPrefix(key, "cloudfront-") || key == "cookie" || key == "referer" {
					r.Out.Header.Del(name)
				}
			}
			r.Out.Header.Set("X-Forwarded-Host", origin.Host+ProxyPrefix)
			r.Out.Header.Set("X-Forwarded-Proto", origin.Scheme)
		},
		ModifyResponse: func(res *http.Response) error {
			res.Header.Del("Set-Cookie")
			res.Header.Del("Clear-Site-Data")
			res.Header.Del("Service-Worker-Allowed")
			res.Header.Del("Access-Control-Allow-Origin")
			res.Header.Del("Access-Control-Allow-Credentials")
			res.Header.Set("X-Frame-Options", "SAMEORIGIN")
			res.Header.Add("Content-Security-Policy", "frame-ancestors 'self'; object-src 'none'")
			if raw := res.Header.Get("Location"); raw != "" {
				target, err := url.Parse(raw)
				if err != nil || target.User != nil || (target.Host != "" && target.Host != p.internal.Host && target.Host != origin.Host) {
					return errors.New("unexpected Office redirect")
				}
				if !strings.HasPrefix(target.Path, "/") {
					target = res.Request.URL.ResolveReference(target)
				}
				name := strings.TrimPrefix(target.Path, ProxyPrefix+"/")
				if name != target.Path {
					name = "/" + name
				}
				if !cleanOfficePath(name, target.RawPath) || !browserRoute(name, res.Request.Method) {
					return errors.New("unexpected Office redirect route")
				}
				target.Scheme, target.Host, target.Path = "", "", ProxyPrefix+name
				res.Header.Set("Location", target.String())
			}
			return nil
		},
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := strings.TrimPrefix(r.URL.Path, ProxyPrefix)
		if !cleanOfficePath(name, r.URL.RawPath) || !browserRoute(name, r.Method) {
			http.NotFound(w, r)
			return
		}
		w.Header().Del("Content-Security-Policy")
		proxy.ServeHTTP(w, r)
	})
}

func cleanOfficePath(name, raw string) bool {
	return raw == "" && strings.HasPrefix(name, "/") &&
		path.Clean(name) == strings.TrimSuffix(name, "/") && !strings.ContainsAny(name, "\\%")
}
