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
	"os/exec"
	"os/signal"
	"runtime"
	"strings"
	"syscall"
	"time"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/engine"
	"github.com/MARETU01/godocs/internal/engine/onlyoffice"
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
	if err := run(ctx, *path); err != nil {
		slog.Error("startup or server failed", "error", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, file string) error {
	s, err := config.Load(file)
	if err != nil {
		return err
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
	var officeListener net.Listener
	if s.OfficeManaged {
		s.OnlyOfficeSecret, err = config.InitializeOfficeKey(s.OfficeKeyPath, s.OnlyOfficeSecret)
		if err != nil {
			return fmt.Errorf("initialize ONLYOFFICE key: %w", err)
		}
		officeListener, err = net.Listen("tcp", s.OfficeCallbackListen)
		if err != nil {
			return fmt.Errorf("listen for ONLYOFFICE callbacks: %w", err)
		}
		defer officeListener.Close()
	}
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
	h := handler.Handler{Documents: documents, Tasks: tasks, Registry: registry, Office: onlyoffice.New(s, root, documents), UploadBytes: s.UploadBytes(), Log: log, Settings: s.Status()}
	assets := webassets.Assets()
	r := router.Setup(h, s, assets)
	server := &http.Server{Handler: r, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 3 * time.Minute, WriteTimeout: 5 * time.Minute, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 32 << 10}
	if s.TLSCert != "" {
		server.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12, Certificates: []tls.Certificate{certificate}}
	}
	if ip := net.ParseIP(s.Host); s.Password == "" && s.Host != "localhost" && (ip == nil || !ip.IsLoopback()) {
		log.Warn("password is disabled on a non-loopback listener")
	}
	finished := make(chan error, 3)
	var officeServer *http.Server
	if officeListener != nil {
		officeServer = &http.Server{Handler: router.OfficeCallbacks(h), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: 4 * time.Minute, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 32 << 10}
		go func() { finished <- officeServer.Serve(officeListener) }()
	}
	var quic *http3.Server
	if udp != nil {
		quic = &http3.Server{Addr: s.Address(), TLSConfig: http3.ConfigureTLSConfig(server.TLSConfig), Handler: r, MaxHeaderBytes: 32 << 10, IdleTimeout: 60 * time.Second}
		server.Handler = http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			_ = quic.SetQUICHeaders(w.Header())
			r.ServeHTTP(w, req)
		})
		go func() { finished <- quic.Serve(udp) }()
	}
	go func() {
		if server.TLSConfig != nil {
			finished <- server.ServeTLS(listener, "", "")
			return
		}
		finished <- server.Serve(listener)
	}()
	log.Info("GoDocs listening", "address", s.Address(), "embedded", assets != nil, "http3", s.HTTP3)
	if s.OpenBrowser && assets != nil {
		if err := browser(s); err != nil {
			log.Warn("could not open browser")
		}
	}
	select {
	case err = <-finished:
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer cancel()
	if officeServer != nil {
		done := make(chan struct{})
		go func() {
			defer close(done)
			if officeServer.Shutdown(shutdown) != nil {
				_ = officeServer.Close()
			}
		}()
		defer func() { <-done }()
	}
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

func browser(s config.Settings) error {
	target := s.PublicOrigin
	if target == "" {
		host := s.Host
		if host == "0.0.0.0" || host == "::" {
			host = "127.0.0.1"
		}
		scheme := "http"
		if s.TLSCert != "" {
			scheme = "https"
		}
		target = scheme + "://" + net.JoinHostPort(host, fmt.Sprint(s.Port))
	}
	var command *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		command = exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", target)
	case "darwin":
		command = exec.Command("open", target)
	default:
		command = exec.Command("xdg-open", target)
	}
	if err := command.Start(); err != nil {
		return err
	}
	go func() { _ = command.Wait() }()
	return nil
}
