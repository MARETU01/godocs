package onlyoffice

import (
	"bufio"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/MARETU01/godocs/internal/config"
)

func TestBrowserProxyRoutesAndHeaders(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Forwarded-Host") != "docs.example.test:9443/office" || r.Header.Get("X-Forwarded-Proto") != "https" ||
			r.Header.Get("Cookie") != "" || r.Header.Get("Forwarded") != "" || r.Header.Get("X-Forwarded-Prefix") != "" || r.Header.Get("CloudFront-Forwarded-Proto") != "" {
			t.Error("incorrect upstream forwarding headers")
		}
		if r.URL.Path == "/web-apps/apps/documenteditor/main/index.html" {
			http.Redirect(w, r, "/10.0.0-abc/web-apps/apps/documenteditor/main/index.html", http.StatusFound)
			return
		}
		if r.URL.Path == "/web-apps/invalid" {
			http.Redirect(w, r, "/internal/connections/edit", http.StatusFound)
			return
		}
		if r.URL.Path != "/web-apps/apps/api/documents/api.js" || r.URL.RawQuery != "version=1" {
			t.Error("unexpected upstream route")
		}
		w.Header().Set("Set-Cookie", "godocs_session=unexpected")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Service-Worker-Allowed", "/")
		io.WriteString(w, "DocsAPI")
	}))
	defer upstream.Close()
	provider := New(config.Settings{OfficeManaged: true, OnlyOfficeInternalURL: upstream.URL}, nil, nil)
	origin, _ := url.Parse("https://docs.example.test:9443")
	proxy := provider.BrowserProxy(origin)
	for _, entry := range []struct {
		path   string
		status int
	}{
		{"/web-apps/apps/api/documents/api.js?version=1", 200}, {"/web-apps/apps/documenteditor/main/index.html", 302}, {"/web-apps/invalid", 502},
		{"/admin", 404}, {"/10.0.0-abc/internal/connections/edit", 404}, {"/10.0.0.12/command", 404},
		{"/web-apps/%2e%2e/internal", 404}, {"/web-apps/%252e%252e/internal", 404}, {"/web-apps//../internal", 404}, {"/web-apps/%5cinternal", 404},
	} {
		t.Run(entry.path, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, ProxyPrefix+entry.path, nil)
			for _, header := range []string{"Cookie", "Forwarded", "X-Forwarded-Host", "X-Forwarded-Prefix", "CloudFront-Forwarded-Proto"} {
				req.Header.Set(header, "incoming")
			}
			res := httptest.NewRecorder()
			proxy.ServeHTTP(res, req)
			if res.Code != entry.status {
				t.Fatalf("got HTTP %d", res.Code)
			}
			if entry.status == 200 && (res.Header().Get("X-Frame-Options") != "SAMEORIGIN" || res.Header().Get("Set-Cookie") != "" || res.Header().Get("Service-Worker-Allowed") != "") {
				t.Fatal("unexpected browser response headers")
			}
			if entry.status == 302 && res.Header().Get("Location") != ProxyPrefix+"/10.0.0-abc/web-apps/apps/documenteditor/main/index.html" {
				t.Fatal("redirect left the proxy route")
			}
		})
	}
}

func TestBrowserProxyUpgrade(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Upgrade") != "websocket" {
			t.Error("missing upgrade header")
		}
		connection, stream, err := http.NewResponseController(w).Hijack()
		if err != nil {
			t.Error(err)
			return
		}
		defer connection.Close()
		fmt.Fprint(stream, "HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n")
		stream.Flush()
		text, err := stream.ReadString('\n')
		if err == nil {
			io.WriteString(connection, text)
		}
	}))
	defer upstream.Close()
	provider := New(config.Settings{OfficeManaged: true, OnlyOfficeInternalURL: upstream.URL}, nil, nil)
	origin, _ := url.Parse("http://127.0.0.1:9816")
	server := httptest.NewServer(provider.BrowserProxy(origin))
	defer server.Close()
	address, _ := url.Parse(server.URL)
	conn, err := net.Dial("tcp", address.Host)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(10 * time.Second))
	fmt.Fprintf(conn, "GET /office/10.0.0-abc/doc/%s/c/?transport=websocket HTTP/1.1\r\nHost: %s\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n", strings.Repeat("a", 32), address.Host)
	reader := bufio.NewReader(conn)
	res, err := http.ReadResponse(reader, nil)
	if err != nil || res.StatusCode != 101 {
		t.Fatalf("upgrade failed: %v", err)
	}
	io.WriteString(conn, "editor message\n")
	if line, err := reader.ReadString('\n'); err != nil || line != "editor message\n" {
		t.Fatalf("no response through upgraded connection: %v", err)
	}
}
