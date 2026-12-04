package router

import (
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"

	"github.com/MARETU01/godocs/internal/config"
)

type workspaceOrigin struct {
	public  *url.URL
	proxies []netip.Prefix
	host    string
}

func (o workspaceOrigin) forRequest(r *http.Request) *url.URL {
	if o.public != nil {
		if !strings.EqualFold(r.Host, o.public.Host) {
			return nil
		}
		return o.public
	}
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	host := r.Host
	trusted := false
	peer, _, _ := net.SplitHostPort(r.RemoteAddr)
	if ip, err := netip.ParseAddr(peer); err == nil {
		for _, prefix := range o.proxies {
			if !prefix.Contains(ip.Unmap()) {
				continue
			}
			trusted = true
			if values := r.Header.Values("X-Forwarded-Proto"); len(values) != 0 {
				if len(values) != 1 || values[0] != "http" && values[0] != "https" {
					return nil
				}
				scheme = values[0]
			}
			if values := r.Header.Values("X-Forwarded-Host"); len(values) != 0 {
				if len(values) != 1 {
					return nil
				}
				host = values[0]
			}
			break
		}
	}
	origin, err := config.Origin(scheme + "://" + host)
	if err != nil || origin.Host != host {
		return nil
	}
	if !trusted && !strings.EqualFold(origin.Hostname(), o.host) && !strings.EqualFold(strings.TrimSuffix(origin.Hostname(), "."), "localhost") && net.ParseIP(origin.Hostname()) == nil {
		return nil
	}
	return origin
}

func matchesOrigin(value string, expected *url.URL) bool {
	u, err := config.Origin(value)
	return err == nil && expected != nil && u.Scheme == expected.Scheme && strings.EqualFold(u.Host, expected.Host)
}
