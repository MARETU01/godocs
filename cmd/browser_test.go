package main

import (
	"net"
	"runtime"
	"testing"
	"time"

	"github.com/MARETU01/godocs/internal/config"
)

func TestBrowserURL(t *testing.T) {
	for _, item := range []struct{ name, host, cert, origin, want string }{
		{"local", "127.0.0.1", "", "", "http://127.0.0.1:9827"},
		{"wildcard-ipv4", "0.0.0.0", "", "", "http://127.0.0.1:9827"},
		{"wildcard-ipv6", "::", "cert.pem", "", "https://[::1]:9827"},
		{"tls-name", "localhost", "cert.pem", "", "https://localhost:9827"},
		{"scoped-address", "fe80::1%eth0", "", "", "http://[fe80::1%25eth0]:9827"},
		{"reverse-proxy", "127.0.0.1", "", "https://docs.example.net", "https://docs.example.net"},
	} {
		t.Run(item.name, func(t *testing.T) {
			s := config.Settings{Host: item.host, Port: 9827, TLSCert: item.cert, PublicOrigin: item.origin}
			if got := browserURL(s); got != item.want {
				t.Fatalf("browser URL = %q, want %q", got, item.want)
			}
		})
	}
}

func TestReadyListenerSignalsWhenAccepting(t *testing.T) {
	tcp, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer tcp.Close()
	listener := &readyListener{Listener: tcp, ready: make(chan struct{})}
	select {
	case <-listener.ready:
		t.Fatal("listener signaled before Accept")
	default:
	}
	done := make(chan error, 1)
	go func() {
		conn, err := listener.Accept()
		if err == nil {
			err = conn.Close()
		}
		done <- err
	}()
	select {
	case <-listener.ready:
	case <-time.After(3 * time.Second):
		t.Fatal("listener did not signal at Accept")
	}
	conn, err := net.DialTimeout("tcp", tcp.Addr().String(), 3*time.Second)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

func TestLinuxBrowserNeedsDesktopSession(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux desktop session")
	}
	t.Setenv("DISPLAY", "")
	t.Setenv("WAYLAND_DISPLAY", "")
	if browserCommand("http://127.0.0.1:9816") != nil {
		t.Fatal("headless startup would launch a browser")
	}
	t.Setenv("WAYLAND_DISPLAY", "wayland-0")
	if browserCommand("http://127.0.0.1:9816") == nil {
		t.Fatal("Wayland desktop startup did not select an opener")
	}
}
