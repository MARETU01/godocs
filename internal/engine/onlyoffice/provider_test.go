package onlyoffice

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/format"
	"github.com/MARETU01/godocs/internal/service"
	"github.com/MARETU01/godocs/internal/storage"
)

func TestSignedCallbackPublishesOnceAndRejectsStaleSessions(t *testing.T) {
	root, err := storage.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	documents, err := service.OpenDocuments(root, 2<<20, 5)
	if err != nil {
		t.Fatal(err)
	}
	original, err := format.Word([]string{"original text"})
	if err != nil {
		t.Fatal(err)
	}
	doc, err := documents.Create(t.Context(), "test.docx", "", original)
	if err != nil {
		t.Fatal(err)
	}
	var downloads atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/healthcheck":
			io.WriteString(w, "true")
		case "/cache/files/saved.docx":
			downloads.Add(1)
			content, err := format.Word([]string{"saved through an authenticated callback"})
			if err != nil {
				w.WriteHeader(500)
				return
			}
			_, _ = io.Copy(w, content)
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()
	s := config.Settings{OfficeManaged: true, OnlyOfficeInternalURL: server.URL, OnlyOfficeCallbackBase: "http://godocs:9818", OnlyOfficeSecret: strings.Repeat("example", 6)}
	p := New(s, root, documents)
	origin, _ := url.Parse("https://docs.example.test:9443")
	view, err := p.Create(t.Context(), doc.ID, "en", SessionOptions{Mode: "view", Origin: origin})
	if err != nil {
		t.Fatal(err)
	}
	settings := view["config"].(map[string]any)
	editor := settings["editorConfig"].(map[string]any)
	permissions := settings["document"].(map[string]any)["permissions"].(map[string]bool)
	if editor["mode"] != "view" || editor["callbackUrl"] != nil || permissions["edit"] || view["script"] != "/office/web-apps/apps/api/documents/api.js" {
		t.Fatal("read-only preview received editor privileges or a separate origin")
	}
	open := func() (sessionID, token string) {
		t.Helper()
		response, err := p.Create(t.Context(), doc.ID, "en", SessionOptions{Mode: "edit", Origin: origin})
		if err != nil {
			t.Fatal(err)
		}
		settings := response["config"].(map[string]any)
		editor := settings["editorConfig"].(map[string]any)
		endpoint, err := url.Parse(editor["callbackUrl"].(string))
		if err != nil {
			t.Fatal(err)
		}
		if endpoint.Host != "godocs:9818" {
			t.Fatal("callback escaped the internal listener")
		}
		sessionID = strings.TrimPrefix(endpoint.Path, "/api/v1/editors/onlyoffice/callback/")
		return sessionID, endpoint.Query().Get("token")
	}
	first, token := open()
	stale, staleToken := open()
	sign := func(c Callback) string {
		t.Helper()
		token, err := p.sign(map[string]any{"payload": c})
		if err != nil {
			t.Fatal(err)
		}
		return "Bearer " + token
	}
	in := Callback{Key: first, Status: 6, URL: origin.String() + "/office/cache/files/saved.docx"}
	if err := p.Handle(t.Context(), first, token, "Bearer forged", in); !errors.Is(err, ErrToken) {
		t.Fatalf("forged callback: %v", err)
	}
	for _, status := range []int{6, 2} {
		in.Status = status
		if err := p.Handle(t.Context(), first, token, sign(in), in); err != nil {
			t.Fatal(err)
		}
	}
	if downloads.Load() != 1 {
		t.Fatal("duplicate callback fetched the result again")
	}
	updated, err := documents.Get(doc.ID)
	if err != nil || len(updated.Versions) != 2 {
		t.Fatalf("expected one published revision: %v", err)
	}
	if state, err := p.Status(first); err != nil || state.Failed || state.Revision != updated.Version.ID {
		t.Fatalf("callback revision was not visible to the session: %v", err)
	}
	in.Key = stale
	if err := p.Handle(t.Context(), stale, staleToken, sign(in), in); !errors.Is(err, service.ErrConflict) {
		t.Fatalf("stale callback: %v", err)
	}
	if _, err := p.pull(context.Background(), "http://127.0.0.1:1/cache/files/saved.docx", ""); !errors.Is(err, ErrToken) {
		t.Fatalf("unexpected host policy: %v", err)
	}
}
