package onlyoffice

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"strings"
	"sync"
	"time"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/service"
	"github.com/MARETU01/godocs/internal/storage"
)

var ErrToken = errors.New("invalid editor token")

const ProxyPrefix = "/office"

type session struct {
	ID        string          `json:"id"`
	Document  string          `json:"document"`
	Original  string          `json:"original"`
	Version   string          `json:"version"`
	Closed    bool            `json:"closed"`
	ReadOnly  bool            `json:"readOnly,omitempty"`
	Origin    string          `json:"origin,omitempty"`
	SaveError bool            `json:"saveError,omitempty"`
	Expires   time.Time       `json:"expires"`
	Seen      map[string]bool `json:"seen,omitempty"`
}

type Provider struct {
	root                       *storage.Root
	docs                       *service.Documents
	public, internal, callback *url.URL
	managed                    bool
	secret                     []byte
	client                     *http.Client
	mu                         sync.Mutex
	active                     int
	availability               bool
	checked                    time.Time
	locks                      [64]sync.Mutex
}

func New(s config.Settings, root *storage.Root, docs *service.Documents) *Provider {
	if !s.OfficeManaged && s.OnlyOfficeURL == "" {
		return nil
	}
	public, _ := config.Origin(s.OnlyOfficeURL)
	internal, _ := config.Origin(s.OnlyOfficeInternalURL)
	callback, _ := config.Origin(s.OnlyOfficeCallbackBase)
	transport := &http.Transport{DialContext: (&net.Dialer{Timeout: 4 * time.Second}).DialContext, MaxIdleConnsPerHost: 4, ResponseHeaderTimeout: 10 * time.Second, DisableCompression: true}
	timeout := time.Duration(s.OfficeTimeoutSeconds) * time.Second
	if timeout == 0 {
		timeout = 40 * time.Second
	}
	return &Provider{root: root, docs: docs, public: public, internal: internal, callback: callback, managed: s.OfficeManaged, secret: []byte(s.OnlyOfficeSecret),
		client: &http.Client{Timeout: timeout, Transport: transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

func (p *Provider) Origin() string {
	if p == nil || p.managed {
		return ""
	}
	return p.public.String()
}

func (p *Provider) Available(ctx context.Context) bool {
	if p == nil {
		return false
	}
	p.mu.Lock()
	if time.Since(p.checked) < 3*time.Second {
		v := p.availability
		p.mu.Unlock()
		return v
	}
	p.mu.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.internal.String()+"/healthcheck", nil)
	if err != nil {
		return false
	}
	res, err := p.client.Do(req)
	ok := false
	if err == nil {
		data, read := io.ReadAll(io.LimitReader(res.Body, 16))
		res.Body.Close()
		ok = res.StatusCode == http.StatusOK && read == nil && strings.TrimSpace(string(data)) == "true"
	}
	p.mu.Lock()
	p.checked = time.Now()
	p.availability = ok
	p.mu.Unlock()
	return ok
}

type SessionOptions struct {
	Mode   string
	Origin *url.URL
}

func (p *Provider) Create(ctx context.Context, id, lang string, options SessionOptions) (map[string]any, error) {
	if !p.Available(ctx) {
		return nil, service.ErrUnavailable
	}
	doc, err := p.docs.Get(id)
	if err != nil {
		return nil, err
	}
	kind := map[string]string{"docx": "word", "xlsx": "cell", "pptx": "slide", "pdf": "pdf"}[doc.Format]
	if kind == "" {
		return nil, service.ErrInvalid
	}
	if lang != "zh-CN" {
		lang = "en"
	}
	mode := options.Mode
	if mode == "" {
		mode = "edit"
	}
	if mode != "edit" && mode != "view" || p.managed && options.Origin == nil {
		return nil, service.ErrInvalid
	}
	origin := p.Origin()
	scriptBase := origin
	if p.managed {
		origin = options.Origin.String()
		scriptBase = ProxyPrefix
	}
	readOnly := mode == "view"
	p.mu.Lock()
	defer p.mu.Unlock()
	list, err := fs.ReadDir(p.root.FS(), "sessions")
	if err != nil {
		return nil, err
	}
	active := 0
	var reusable session
	for _, f := range list {
		name := f.Name()
		if !strings.HasSuffix(name, ".json") || !storage.ValidID(strings.TrimSuffix(name, ".json")) {
			continue
		}
		var old session
		if err := storage.ReadJSON(p.root.Root, "sessions/"+name, &old); err != nil {
			return nil, err
		}
		if time.Now().After(old.Expires) {
			_ = p.root.Remove("sessions/" + name)
		} else if !old.Closed && !old.ReadOnly {
			active++
		} else if readOnly && !old.Closed && old.Document == id && old.Version == doc.Version.ID && old.Origin == origin && time.Until(old.Expires) > time.Minute {
			reusable = old
		}
	}
	if !readOnly && active >= 32 || len(list) > 512 && reusable.ID == "" {
		return nil, service.ErrBusy
	}
	s := reusable
	if s.ID == "" {
		s = session{ID: storage.ID(), Document: id, Original: doc.Version.ID, Version: doc.Version.ID, Expires: time.Now().Add(8 * time.Hour).UTC(), ReadOnly: readOnly, Origin: origin}
	}
	fileURL := p.callback.String() + "/api/v1/editors/onlyoffice/files/" + s.ID + "?token=" + p.capability(s, "file")
	callbackURL := p.callback.String() + "/api/v1/editors/onlyoffice/callback/" + s.ID + "?token=" + p.capability(s, "callback")
	settings := map[string]any{
		"documentType": kind,
		"document": map[string]any{"fileType": doc.Format, "key": s.ID, "title": doc.Name, "url": fileURL,
			"permissions": map[string]bool{"edit": !readOnly, "download": true, "print": true, "comment": !readOnly, "fillForms": !readOnly}},
		"editorConfig": map[string]any{"mode": mode, "lang": lang,
			"user": map[string]string{"id": storage.ID(), "name": "GoDocs"}, "customization": map[string]any{"forcesave": !readOnly, "plugins": false, "macros": false, "macrosMode": "disable"}},
		"width": "100%", "height": "100%",
	}
	if !readOnly {
		settings["editorConfig"].(map[string]any)["callbackUrl"] = callbackURL
	}
	claims := make(map[string]any, len(settings)+1)
	for key, value := range settings {
		claims[key] = value
	}
	claims["exp"] = time.Now().Add(15 * time.Minute).Unix()
	token, err := p.sign(claims)
	if err != nil {
		return nil, err
	}
	settings["token"] = token
	if reusable.ID == "" {
		if err := p.store(s); err != nil {
			return nil, err
		}
	}
	return map[string]any{"script": scriptBase + "/web-apps/apps/api/documents/api.js", "config": settings, "session": s.ID, "revision": s.Version}, nil
}

func sessionPath(id string) string { return "sessions/" + id + ".json" }
func (p *Provider) store(s session) error {
	return storage.AtomicJSON(p.root.Root, sessionPath(s.ID), s)
}

type SessionStatus struct {
	Revision string `json:"revision"`
	Failed   bool   `json:"failed"`
}

func (p *Provider) Status(id string) (SessionStatus, error) {
	var s session
	if p == nil || !storage.ValidID(id) || storage.ReadJSON(p.root.Root, sessionPath(id), &s) != nil || time.Now().After(s.Expires) {
		return SessionStatus{}, service.ErrNotFound
	}
	return SessionStatus{Revision: s.Version, Failed: s.SaveError}, nil
}

func (p *Provider) capability(s session, purpose string) string {
	text := s.ID + "|" + s.Document + "|" + s.Original + "|" + s.Expires.Format(time.RFC3339) + "|" + purpose
	h := hmac.New(sha256.New, p.secret)
	io.WriteString(h, text)
	return hex.EncodeToString(h.Sum(nil))
}

func (p *Provider) load(id, token, purpose string) (session, error) {
	var s session
	if p == nil || !storage.ValidID(id) || len(token) != 64 {
		return s, ErrToken
	}
	if err := storage.ReadJSON(p.root.Root, sessionPath(id), &s); err != nil || time.Now().After(s.Expires) ||
		!hmac.Equal([]byte(p.capability(s, purpose)), []byte(token)) {
		return s, ErrToken
	}
	return s, nil
}

func (p *Provider) Open(id, token string) (model.Document, model.Version, *os.File, error) {
	s, err := p.load(id, token, "file")
	if err != nil || s.Closed {
		return model.Document{}, model.Version{}, nil, ErrToken
	}
	return p.docs.Open(s.Document, s.Original)
}

type Callback struct {
	Key    string `json:"key"`
	Status int    `json:"status"`
	URL    string `json:"url"`
	Token  string `json:"token"`
}

func (p *Provider) Handle(ctx context.Context, id, token, header string, in Callback) error {
	if p == nil || !storage.ValidID(id) {
		return ErrToken
	}
	jwt := in.Token
	if jwt == "" {
		jwt = strings.TrimPrefix(header, "Bearer ")
	}
	if !p.verify(jwt, in) {
		return ErrToken
	}
	digest := sha256.Sum256([]byte(id))
	mu := &p.locks[int(digest[0])%len(p.locks)]
	mu.Lock()
	defer mu.Unlock()
	s, err := p.load(id, token, "callback")
	if err != nil || in.Key != s.ID || s.ReadOnly {
		return ErrToken
	}
	switch in.Status {
	case 1:
		return nil
	case 4:
		s.Closed = true
		return p.store(s)
	case 3, 7:
		return p.saveFailed(s, service.ErrConflict)
	case 2, 6:
	default:
		return service.ErrInvalid
	}
	revision := sha256.Sum256([]byte(s.ID + "|" + in.URL))
	receipt := hex.EncodeToString(revision[:])
	if s.Seen[receipt] {
		if in.Status == 2 && !s.Closed {
			doc, err := p.docs.Get(s.Document)
			if err == nil && doc.Version.Source == "office:"+receipt {
				s.Closed = true
				return p.store(s)
			}
		}
		return nil
	}
	if s.Closed || len(s.Seen) >= 128 {
		return service.ErrConflict
	}
	doc, err := p.docs.Get(s.Document)
	if err != nil {
		return err
	}
	source := "office:" + receipt
	if doc.Version.ID != s.Version && doc.Version.Source != source {
		return p.saveFailed(s, service.ErrConflict)
	}
	if doc.Version.Source != source {
		file, err := p.pull(ctx, in.URL, s.Origin)
		if err != nil {
			return p.saveFailed(s, err)
		}
		defer file.Close()
		saved, err := p.docs.Save(ctx, s.Document, s.Version, source, file, false)
		if err != nil {
			return p.saveFailed(s, err)
		}
		doc = saved
	}
	if s.Seen == nil {
		s.Seen = map[string]bool{}
	}
	s.Seen[receipt] = true
	s.Version = doc.Version.ID
	s.SaveError = false
	s.Closed = in.Status == 2
	return p.store(s)
}

func (p *Provider) saveFailed(s session, cause error) error {
	s.SaveError = true
	return errors.Join(cause, p.store(s))
}

func (p *Provider) pull(ctx context.Context, raw, origin string) (io.ReadCloser, error) {
	if len(raw) > 4096 {
		return nil, ErrToken
	}
	u, err := url.Parse(raw)
	if err != nil || u.User != nil || u.Fragment != "" || u.RawPath != "" || path.Clean(u.Path) != u.Path || strings.Contains(u.Path, "\\") {
		return nil, ErrToken
	}
	external, _ := config.Origin(origin)
	if external == nil {
		external = p.public
	}
	matches := func(address *url.URL) bool {
		return address != nil && u.Scheme == address.Scheme && strings.EqualFold(u.Host, address.Host)
	}
	if p.managed && matches(external) && strings.HasPrefix(u.Path, ProxyPrefix+"/cache/files/") {
		u.Path = strings.TrimPrefix(u.Path, ProxyPrefix)
	} else if !strings.HasPrefix(u.Path, "/cache/files/") || !(matches(p.internal) || !p.managed && matches(external)) {
		return nil, ErrToken
	}
	u.Scheme, u.Host = p.internal.Scheme, p.internal.Host
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return nil, err
	}
	p.mu.Lock()
	if p.active >= 4 {
		p.mu.Unlock()
		return nil, service.ErrBusy
	}
	p.active++
	p.mu.Unlock()
	release := func() { p.mu.Lock(); p.active--; p.mu.Unlock() }
	response, err := p.client.Do(req)
	if err != nil {
		release()
		return nil, service.ErrUnavailable
	}
	if response.StatusCode != http.StatusOK {
		response.Body.Close()
		release()
		return nil, service.ErrUnavailable
	}
	return body{ReadCloser: response.Body, release: release}, nil
}

type body struct {
	io.ReadCloser
	release func()
}

func (b body) Close() error { defer b.release(); return b.ReadCloser.Close() }

var jwtEncoding = base64.RawURLEncoding

func (p *Provider) sign(value any) (string, error) {
	raw, err := json.Marshal(value)
	if err != nil {
		return "", err
	}
	jwt := jwtEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`)) + "." + jwtEncoding.EncodeToString(raw)
	h := hmac.New(sha256.New, p.secret)
	io.WriteString(h, jwt)
	return jwt + "." + jwtEncoding.EncodeToString(h.Sum(nil)), nil
}

func (p *Provider) verify(token string, expected Callback) bool {
	if len(token) > 32768 {
		return false
	}
	values := strings.Split(token, ".")
	if len(values) != 3 {
		return false
	}
	header, err := jwtEncoding.DecodeString(values[0])
	var alg struct {
		Algorithm string `json:"alg"`
	}
	if err != nil || json.Unmarshal(header, &alg) != nil || alg.Algorithm != "HS256" {
		return false
	}
	signature, err := jwtEncoding.DecodeString(values[2])
	if err != nil {
		return false
	}
	h := hmac.New(sha256.New, p.secret)
	io.WriteString(h, values[0]+"."+values[1])
	if !hmac.Equal(h.Sum(nil), signature) {
		return false
	}
	raw, err := jwtEncoding.DecodeString(values[1])
	var claims struct {
		Callback
		Payload   *Callback `json:"payload"`
		Expires   int64     `json:"exp"`
		NotBefore int64     `json:"nbf"`
	}
	if err != nil || json.Unmarshal(raw, &claims) != nil {
		return false
	}
	now := time.Now().Unix()
	if claims.Expires != 0 && now > claims.Expires || claims.NotBefore > now+10 {
		return false
	}
	observed := claims.Callback
	if claims.Payload != nil {
		observed = *claims.Payload
	}
	return observed.Status == expected.Status && observed.Key == expected.Key && observed.URL == expected.URL
}
