package main

import (
	"context"
	"log/slog"
	"net"
	"net/url"
	"os"
	"os/exec"
	"runtime"
	"strconv"
	"sync"

	"github.com/MARETU01/godocs/internal/config"
)

// The HTTP server reaches Accept after preparing the handler and TLS.
type readyListener struct {
	net.Listener
	ready chan struct{}
	once  sync.Once
}

func (l *readyListener) Accept() (net.Conn, error) {
	l.once.Do(func() { close(l.ready) })
	return l.Listener.Accept()
}

func localHost(host string) string {
	if ip := net.ParseIP(host); ip.IsUnspecified() {
		if ip.To4() != nil {
			return "127.0.0.1"
		}
		return "::1"
	}
	return host
}

func browserURL(s config.Settings) string {
	if s.PublicOrigin != "" {
		return s.PublicOrigin
	}
	target := url.URL{Scheme: "http", Host: net.JoinHostPort(localHost(s.Host), strconv.Itoa(s.Port))}
	if s.TLSCert != "" {
		target.Scheme = "https"
	}
	return target.String()
}

func browserCommand(target string) *exec.Cmd {
	switch runtime.GOOS {
	case "windows":
		return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", target)
	case "darwin":
		return exec.Command("open", target)
	case "linux":
		if os.Getenv("DISPLAY") != "" || os.Getenv("WAYLAND_DISPLAY") != "" {
			return exec.Command("xdg-open", target)
		}
	}
	return nil
}

func openBrowserWhenReady(ctx context.Context, ready <-chan struct{}, log *slog.Logger, command *exec.Cmd) {
	select {
	case <-ready:
	case <-ctx.Done():
		return
	}
	if ctx.Err() != nil {
		return
	}
	if err := command.Run(); err != nil {
		log.Warn("could not open browser", "error", err)
	}
}
