package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestManagedOfficeStartupAndRestart(t *testing.T) {
	dir := t.TempDir()
	keyPath := filepath.Join(dir, "jwt")
	addresses := make([]string, 2)
	listeners := make([]net.Listener, 0, len(addresses))
	for i := range addresses {
		listener, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		addresses[i] = listener.Addr().String()
		listeners = append(listeners, listener)
	}
	for _, listener := range listeners {
		listener.Close()
	}
	_, port, _ := net.SplitHostPort(addresses[0])
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/web-apps/apps/api/documents/api.js" || r.Header.Get("X-Forwarded-Host") != "docs.example.test:9443/office" || r.Header.Get("X-Forwarded-Proto") != "https" {
			t.Errorf("unexpected Office upstream request: %s", r.URL.Path)
		}
		io.WriteString(w, "window.DocsAPI = {}")
	}))
	defer upstream.Close()
	for key, value := range map[string]string{
		"HOST": "127.0.0.1", "PORT": port, "DATA_DIR": filepath.Join(dir, "data"), "PUBLIC_ORIGIN": "https://docs.example.test:9443",
		"OFFICE_MANAGED": "true", "OFFICE_KEY_PATH": keyPath, "OFFICE_CALLBACK_LISTEN": addresses[1],
		"ONLYOFFICE_CALLBACK_BASE": "http://" + addresses[1], "ONLYOFFICE_INTERNAL_URL": upstream.URL,
	} {
		t.Setenv("GODOCS_"+key, value)
	}
	client := &http.Client{Timeout: 2 * time.Second}
	var original []byte
	for range 2 {
		func() {
			ctx, cancel := context.WithCancel(t.Context())
			done := make(chan error, 1)
			go func() { done <- run(ctx, "config/config.yaml") }()
			defer func() {
				cancel()
				select {
				case err := <-done:
					if err != nil {
						t.Error(err)
					}
				case <-time.After(15 * time.Second):
					t.Error("managed server did not stop")
				}
			}()
			for attempt := 0; ; attempt++ {
				res, err := client.Get("http://" + addresses[0] + "/api/v1/health")
				if err == nil {
					res.Body.Close()
					if res.StatusCode == 200 {
						break
					}
				}
				if attempt == 60 {
					t.Fatal("managed server did not become healthy")
				}
				time.Sleep(50 * time.Millisecond)
			}
			key, err := os.ReadFile(keyPath)
			if err != nil || len(key) != 65 {
				t.Fatal("missing initialized key")
			}
			if original == nil {
				original = key
			} else if !bytes.Equal(original, key) {
				t.Fatal("restart changed the signing key")
			}
			for _, entry := range []struct {
				address, host, path string
				status              int
			}{
				{addresses[0], "docs.example.test:9443", "/office/web-apps/apps/api/documents/api.js", 200},
				{addresses[0], "unexpected.example.test:9443", "/office/web-apps/apps/api/documents/api.js", 400},
				{addresses[0], "docs.example.test:9443", "/api/v1/editors/onlyoffice/files/invalid", 404},
				{addresses[1], "", "/api/v1/editors/onlyoffice/files/invalid", 403},
				{addresses[1], "", "/api/v1/documents", 404},
			} {
				req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("http://%s%s", entry.address, entry.path), nil)
				if err != nil {
					t.Fatal(err)
				}
				if entry.host != "" {
					req.Host = entry.host
				}
				req.Header.Set("X-Forwarded-Host", "untrusted.example.test")
				res, err := client.Do(req)
				if err != nil {
					t.Fatal(err)
				}
				res.Body.Close()
				if res.StatusCode != entry.status {
					t.Fatalf("unexpected status %d for %s", res.StatusCode, entry.path)
				}
			}
		}()
	}
}
