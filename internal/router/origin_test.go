package router

import (
	"net/http/httptest"
	"testing"

	"github.com/MARETU01/godocs/internal/config"
)

func TestManagedBrowserOrigin(t *testing.T) {
	networks, err := (config.Settings{TrustedProxies: "192.0.2.11/32"}).ProxyNetworks()
	if err != nil {
		t.Fatal(err)
	}
	policy := workspaceOrigin{managed: true, proxies: networks}
	r := httptest.NewRequest("GET", "http://127.0.0.2:9826/office/web-apps/app.js", nil)
	r.RemoteAddr = "192.0.2.12:12444"
	r.Header.Set("X-Forwarded-Host", "docs.example.test:9443")
	r.Header.Set("X-Forwarded-Proto", "https")
	if u := policy.forRequest(r); u == nil || u.String() != "http://127.0.0.2:9826" {
		t.Fatal("untrusted headers changed the origin")
	}
	r.RemoteAddr = "192.0.2.11:12444"
	if u := policy.forRequest(r); u == nil || u.String() != "https://docs.example.test:9443" {
		t.Fatal("trusted proxy origin was not resolved")
	}
	r.Header.Set("X-Forwarded-Host", "docs.example.test:9443, attacker.example.test")
	if policy.forRequest(r) != nil {
		t.Fatal("accepted ambiguous forwarding headers")
	}
	r.RemoteAddr = "192.0.2.12:12444"
	r.Host = "attacker.example.test"
	if policy.forRequest(r) != nil {
		t.Fatal("accepted a hostname without trusted configuration")
	}
	policy.public, _ = config.Origin("https://docs.example.test:9443")
	r.Host = "docs.example.test:9443"
	if u := policy.forRequest(r); u == nil || u.String() != "https://docs.example.test:9443" {
		t.Fatal("explicit public origin did not take precedence")
	}
}
