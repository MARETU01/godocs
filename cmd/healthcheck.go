package main

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/MARETU01/godocs/internal/config"
)

func healthcheck(ctx context.Context, file string) error {
	settings, err := config.Load(file)
	if err != nil {
		return err
	}

	host := settings.Host
	switch host {
	case "0.0.0.0":
		host = "127.0.0.1"
	case "::":
		host = "::1"
	}
	_, port, err := net.SplitHostPort(settings.Address())
	if err != nil {
		return err
	}
	address := net.JoinHostPort(host, port)
	endpoint := url.URL{Scheme: "http", Host: address, Path: "/api/v1/health"}
	dialer := net.Dialer{Timeout: 3 * time.Second}
	transport := &http.Transport{
		DialContext: func(ctx context.Context, network, _ string) (net.Conn, error) {
			return dialer.DialContext(ctx, network, address)
		},
		DisableKeepAlives: true,
	}

	if settings.TLSCert != "" {
		endpoint.Scheme = "https"
		encoded, err := os.ReadFile(settings.TLSCert)
		if err != nil {
			return err
		}
		block, _ := pem.Decode(encoded)
		if block == nil || block.Type != "CERTIFICATE" {
			return errors.New("invalid health check certificate")
		}
		leaf, err := x509.ParseCertificate(block.Bytes)
		if err != nil {
			return err
		}
		roots := x509.NewCertPool()
		roots.AppendCertsFromPEM(encoded)
		name := host
		if len(leaf.DNSNames) > 0 {
			name = leaf.DNSNames[0]
			if suffix, wildcard := strings.CutPrefix(name, "*."); wildcard {
				name = "health." + suffix
			}
		} else if len(leaf.IPAddresses) > 0 {
			name = leaf.IPAddresses[0].String()
		}
		transport.TLSClientConfig = &tls.Config{
			MinVersion: tls.VersionTLS12,
			RootCAs:    roots,
			ServerName: name,
			VerifyConnection: func(state tls.ConnectionState) error {
				if len(state.PeerCertificates) == 0 || !bytes.Equal(state.PeerCertificates[0].Raw, leaf.Raw) {
					return errors.New("unexpected health check certificate")
				}
				return nil
			},
		}
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint.String(), nil)
	if err != nil {
		return err
	}
	client := http.Client{
		Transport: transport,
		Timeout:   3 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
	response, err := client.Do(req)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return errors.New("health endpoint is unavailable")
	}
	return nil
}
