package main

import (
	"context"
	"crypto/tls"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/engine"
	"github.com/MARETU01/godocs/internal/handler"
	"github.com/MARETU01/godocs/internal/router"
	"github.com/MARETU01/godocs/internal/service"
	"github.com/MARETU01/godocs/internal/storage"
	"github.com/MARETU01/godocs/internal/webassets"
	"github.com/quic-go/quic-go/http3"
)

func main() {
	if len(os.Args) > 1 && os.Args[1] == "sandbox-exec" {
		if err := engine.SandboxExec(os.Args[2:]); err != nil {
			fmt.Fprintln(os.Stderr, "converter sandbox:", err)
			os.Exit(1)
		}
		return
	}
	path := flag.String("config", "config/config.yaml", "path to the GoDocs YAML configuration")
	probe := flag.Bool("healthcheck", false, "check the configured local HTTP or HTTPS endpoint")
	open := flag.Bool("open", false, "override server.open_browser for builds with the embedded frontend")
	flag.Parse()
	if *probe {
		if err := healthcheck(context.Background(), *path); err != nil {
			fmt.Fprintln(os.Stderr, "GoDocs health check failed")
			os.Exit(1)
		}
		return
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	var openOverride *bool
	flag.Visit(func(f *flag.Flag) {
		if f.Name == "open" {
			openOverride = open
		}
	})
	if err := run(ctx, *path, openOverride); err != nil {
		slog.Error("startup or server failed", "error", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, file string, openOverride *bool) error {
	s, err := config.Load(file)
	if err != nil {
		return err
	}
	if openOverride != nil {
		s.OpenBrowser = *openOverride
	}
	var certificate tls.Certificate
	if s.TLSCert != "" {
		certificate, err = tls.LoadX509KeyPair(s.TLSCert, s.TLSKey)
		if err != nil {
			return fmt.Errorf("load TLS certificate: %w", err)
		}
	}
	var level slog.Level
	if err = level.UnmarshalText([]byte(strings.ToUpper(s.LogLevel))); err != nil {
		return err
	}
	log := slog.New(slog.NewJSONHandler(os.Stderr, &slog.HandlerOptions{Level: level}))
	listener, err := net.Listen("tcp", s.Address())
	if err != nil {
		return err
	}
	defer listener.Close()
	var udp net.PacketConn
	if s.HTTP3 {
		udp, err = net.ListenPacket("udp", s.Address())
		if err != nil {
			return err
		}
		defer udp.Close()
	}
	root, err := storage.Open(s.DataDir)
	if err != nil {
		return err
	}
	defer root.Close()
	documents, err := service.OpenDocuments(root, s.UploadBytes(), s.KeepVersions)
	if err != nil {
		return err
	}
	engine.InitPDF()
	registry := engine.New(s)
	tasks, err := service.OpenTasks(ctx, root, documents, registry, s.Workers, s.QueueSize, s.TaskTimeout(), s.ResultLifetime())
	if err != nil {
		return err
	}
	defer tasks.Close()
	h := handler.Handler{Documents: documents, Tasks: tasks, Registry: registry, UploadBytes: s.UploadBytes(), Log: log, Settings: s.Status()}
	assets := webassets.Assets()
	r := router.Setup(h, s, assets)
	server := &http.Server{Handler: r, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 3 * time.Minute, WriteTimeout: 5 * time.Minute, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 32 << 10}
	if s.TLSCert != "" {
		server.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12, Certificates: []tls.Certificate{certificate}}
	}
	if ip := net.ParseIP(s.Host); s.Password == "" && s.Host != "localhost" && (ip == nil || !ip.IsLoopback()) {
		log.Warn("password is disabled on a non-loopback listener")
	}
	finished := make(chan error, 2)
	var quic *http3.Server
	if udp != nil {
		quic = &http3.Server{Addr: s.Address(), TLSConfig: http3.ConfigureTLSConfig(server.TLSConfig), Handler: r, MaxHeaderBytes: 32 << 10, IdleTimeout: 60 * time.Second}
		server.Handler = http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			_ = quic.SetQUICHeaders(w.Header())
			r.ServeHTTP(w, req)
		})
		go func() { finished <- quic.Serve(udp) }()
	}
	browserCtx, stopBrowser := context.WithCancel(ctx)
	defer stopBrowser()
	if s.OpenBrowser && assets != nil {
		if command := browserCommand(browserURL(s)); command != nil {
			ready := make(chan struct{})
			listener = &readyListener{Listener: listener, ready: ready}
			go openBrowserWhenReady(browserCtx, ready, log, command)
		}
	}
	go func() {
		if server.TLSConfig != nil {
			finished <- server.ServeTLS(listener, "", "")
			return
		}
		finished <- server.Serve(listener)
	}()
	log.Info("GoDocs listening", "address", s.Address(), "embedded", assets != nil, "http3", s.HTTP3)
	select {
	case err = <-finished:
	case <-ctx.Done():
	}
	stopBrowser()
	shutdown, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer cancel()
	if quic != nil {
		done := make(chan struct{})
		go func() {
			defer close(done)
			if quic.Shutdown(shutdown) != nil {
				_ = quic.Close()
			}
		}()
		defer func() { <-done }()
	}
	if server.Shutdown(shutdown) != nil {
		_ = server.Close()
	}
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}
