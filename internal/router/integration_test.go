package router

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"log/slog"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/engine"
	"github.com/MARETU01/godocs/internal/handler"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/service"
	"github.com/MARETU01/godocs/internal/storage"
	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/xuri/excelize/v2"
)

type appTest struct {
	t      *testing.T
	server *httptest.Server
	client *http.Client
}

func testApp(t *testing.T, dir, password string) (*appTest, func()) {
	t.Helper()
	return testAppWithSettings(t, dir, config.Settings{Password: password})
}

func testAppWithSettings(t *testing.T, dir string, settings config.Settings) (*appTest, func()) {
	t.Helper()
	engine.InitPDF()
	root, err := storage.Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	docs, err := service.OpenDocuments(root, 1<<20, 3)
	if err != nil {
		root.Close()
		t.Fatal(err)
	}
	registry := engine.New(settings)
	tasks, err := service.OpenTasks(context.Background(), root, docs, registry, 2, 10, 60*time.Second, time.Hour)
	if err != nil {
		root.Close()
		t.Fatal(err)
	}
	h := handler.Handler{Documents: docs, Tasks: tasks, Registry: registry, UploadBytes: 1 << 20, Log: slog.New(slog.DiscardHandler)}
	server := httptest.NewServer(Setup(h, settings, nil))
	jar, _ := cookiejar.New(nil)
	client := server.Client()
	client.Jar = jar
	client.Timeout = 65 * time.Second
	return &appTest{t: t, server: server, client: client}, func() { server.Close(); tasks.Close(); root.Close() }
}

func (a *appTest) request(method, path string, data []byte, kind string, want int, headers map[string]string) ([]byte, http.Header) {
	a.t.Helper()
	req, err := http.NewRequest(method, a.server.URL+"/api/v1"+path, bytes.NewReader(data))
	if err != nil {
		a.t.Fatal(err)
	}
	if kind != "" {
		req.Header.Set("Content-Type", kind)
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := a.client.Do(req)
	if err != nil {
		a.t.Fatal(err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		a.t.Fatal(err)
	}
	if resp.StatusCode != want {
		a.t.Fatalf("%s %s got %d, want %d: %s", method, path, resp.StatusCode, want, body)
	}
	return body, resp.Header
}

func decodeResponse[T any](t *testing.T, data []byte) T {
	t.Helper()
	var value T
	if err := json.Unmarshal(data, &value); err != nil {
		t.Fatalf("decode %s: %v", data, err)
	}
	return value
}

func (a *appTest) json(method, path string, value any, want int, headers map[string]string) []byte {
	a.t.Helper()
	body, err := json.Marshal(value)
	if err != nil {
		a.t.Fatal(err)
	}
	result, _ := a.request(method, path, body, "application/json", want, headers)
	return result
}

func (a *appTest) upload(name string, data []byte) model.Document {
	a.t.Helper()
	body, _ := a.request("POST", "/uploads?name="+url.QueryEscape(name), data, "application/octet-stream", 201, nil)
	return decodeResponse[model.Document](a.t, body)
}

func (a *appTest) task(req model.TaskRequest) (model.Task, []byte) {
	a.t.Helper()
	task := decodeResponse[model.Task](a.t, a.json("POST", "/conversions", req, 202, nil))
	base := "/tasks/" + task.ID
	events, _ := a.request("GET", base+"/events", nil, "", 200, nil)
	if !bytes.Contains(events, []byte("event: task")) || !bytes.Contains(events, []byte(`"status":"succeeded"`)) {
		a.t.Fatalf("%s: %s", req.Operation, events)
	}
	data, _ := a.request("GET", base+"/result", nil, "", 200, nil)
	return task, data
}

func TestDocumentLifecycleAndAuthorization(t *testing.T) {
	dir := t.TempDir()
	a, stop := testApp(t, dir, "document-test-password")
	defer func() { stop() }()
	a.request("GET", "/documents", nil, "", 401, nil)
	a.json("POST", "/auth/login", map[string]string{"password": "document-test-password"}, 403, map[string]string{"Origin": "https://other.example"})
	a.json("POST", "/auth/login", map[string]string{"password": "document-test-password"}, 200, nil)
	a.json("POST", "/documents", map[string]string{"name": "Research", "kind": "folder"}, 201, nil)
	doc := a.upload("Notes.md", []byte("# 数据\n"))
	docPath := "/documents/" + doc.ID
	data, headers := a.request("GET", docPath+"/content", nil, "", 200, nil)
	if string(data) != "# 数据\n" || headers.Get("ETag") != "\""+doc.Version.ID+"\"" {
		t.Fatal("initial text or ETag mismatch")
	}
	base := map[string]string{"If-Match": headers.Get("ETag")}
	current := []byte("# Saved version\n")
	_, saved := a.request("PUT", docPath+"/content", current, "text/plain", 200, base)
	a.request("PUT", docPath+"/content", []byte("stale overwrite"), "text/plain", 409, base)
	a.request("PUT", docPath+"/content", current, "text/plain", 200, base)
	partial, _ := a.request("GET", docPath+"/download", nil, "", 206, map[string]string{"Range": "bytes=0-4"})
	if string(partial) != "# Sav" {
		t.Fatalf("wrong partial content: %q", partial)
	}
	history, _ := a.request("GET", docPath+"/versions", nil, "", 200, nil)
	if versions := decodeResponse[[]model.Version](t, history); len(versions) != 2 {
		t.Fatalf("idempotent save created %d versions", len(versions))
	}
	a.request("POST", docPath+"/versions/"+doc.Version.ID+"/restore", nil, "", 200, map[string]string{"If-Match": saved.Get("ETag")})
	a.json("PATCH", docPath, map[string]string{"name": "Summary.md", "folder": "Research"}, 200, nil)
	a.json("POST", docPath+"/copy", map[string]string{"name": "Copy.md", "folder": "Research"}, 201, nil)
	a.request("POST", docPath+"/opened", nil, "", 204, nil)
	a.request("POST", "/auth/logout", nil, "", 204, nil)
	a.request("GET", docPath+"/download", nil, "", 401, nil)
	stop()
	a, stop = testApp(t, dir, "")
	reloaded, _ := a.request("GET", docPath+"/content", nil, "", 200, nil)
	if string(reloaded) != "# 数据\n" {
		t.Fatal("restored data did not survive restart")
	}
	list, _ := a.request("GET", "/documents?folder=Research", nil, "", 200, nil)
	result := decodeResponse[struct{ Items []model.Document }](t, list)
	if len(result.Items) != 2 {
		t.Fatalf("unexpected folder after restart: %s", list)
	}
}

func TestFolderCopyAndRecursiveDelete(t *testing.T) {
	a, stop := testApp(t, t.TempDir(), "")
	defer stop()
	root := decodeResponse[model.Document](t, a.json("POST", "/documents", map[string]string{"name": "Research", "kind": "folder"}, 201, nil))
	a.json("POST", "/documents", map[string]string{"name": "Nested", "folder": "Research", "kind": "folder"}, 201, nil)
	file := a.upload("Notes.txt", []byte("Original"))
	a.json("PATCH", "/documents/"+file.ID, map[string]string{"name": file.Name, "folder": "Research/Nested"}, 200, nil)
	a.request("PUT", "/documents/"+file.ID+"/content", []byte("Current"), "text/plain", 200, map[string]string{"If-Match": `"` + file.Version.ID + `"`})
	a.json("POST", "/documents/"+root.ID+"/copy", map[string]string{"name": "Invalid", "folder": "Research/Nested"}, 400, nil)
	copy := decodeResponse[model.Document](t, a.json("POST", "/documents/"+root.ID+"/copy", map[string]string{"name": "Backup"}, 201, nil))
	if copy.ID == root.ID {
		t.Fatal("folder copy reused the source identity")
	}
	data, _ := a.request("GET", "/documents?folder=Backup/Nested", nil, "", 200, nil)
	rows := decodeResponse[struct{ Items []model.Document }](t, data).Items
	if len(rows) != 1 || rows[0].ID == file.ID {
		t.Fatalf("unexpected subtree copy: %s", data)
	}
	clone := "/documents/" + rows[0].ID
	history, _ := a.request("GET", clone+"/versions", nil, "", 200, nil)
	if len(decodeResponse[[]model.Version](t, history)) != 1 {
		t.Fatalf("a folder copy needs its own initial version: %s", history)
	}
	a.request("DELETE", "/documents/"+root.ID, nil, "", 409, nil)
	a.request("DELETE", "/documents/"+root.ID+"?recursive=true", nil, "", 204, nil)
	a.request("GET", "/documents/"+file.ID, nil, "", 404, nil)
	data, _ = a.request("GET", clone+"/content", nil, "", 200, nil)
	if string(data) != "Current" {
		t.Fatalf("removing the source changed the copy: %q", data)
	}
}

func TestEnsureUploadedFolders(t *testing.T) {
	a, stop := testApp(t, t.TempDir(), "")
	defer stop()
	folder := map[string]any{"name": "Empty", "folder": "Dropped/Nested", "kind": "folder", "parents": true}
	a.json("POST", "/documents", folder, 204, nil)
	a.json("POST", "/documents", folder, 204, nil)
	result, _ := a.request("GET", "/documents?folder=Dropped/Nested", nil, "", 200, nil)
	children := decodeResponse[struct{ Items []model.Document }](t, result).Items
	if len(children) != 1 || children[0].Name != "Empty" || children[0].Format != "" {
		t.Fatalf("missing or duplicate empty directory: %s", result)
	}
	a.upload("Collision.txt", []byte("Existing file"))
	a.json("POST", "/documents", map[string]any{"name": "Collision.txt", "kind": "folder", "parents": true}, 409, nil)
	a.json("POST", "/documents", map[string]any{"name": "..", "folder": "Dropped", "kind": "folder", "parents": true}, 400, nil)
}

func TestWorkspaceIsolationOnHTTPS(t *testing.T) {
	h := handler.Handler{Log: slog.New(slog.DiscardHandler)}
	assets := fstest.MapFS{
		"index.html":                               {Data: []byte("<html>Workspace</html>")},
		"assets/zetaoffice-test/index.html":        {Data: []byte("<html>Office</html>")},
		"assets/libreoffice-wasm-test/engine.html": {Data: []byte("<html>Conversion</html>")},
		"assets/worker-test.mjs":                   {Data: []byte("self.onmessage = () => {};")},
	}
	server := httptest.NewTLSServer(Setup(h, config.Settings{}, assets))
	defer server.Close()
	for _, route := range []string{"/", "/documents", "/convert", "/editor/abc", "/office-editor/abc",
		"/assets/zetaoffice-test/index.html", "/assets/libreoffice-wasm-test/engine.html"} {
		t.Run(route, func(t *testing.T) {
			resp, err := server.Client().Get(server.URL + route)
			if err != nil {
				t.Fatal(err)
			}
			defer resp.Body.Close()
			header := resp.Header
			if resp.StatusCode != 200 || header.Get("Cross-Origin-Opener-Policy") != "same-origin" ||
				header.Get("Cross-Origin-Embedder-Policy") != "require-corp" || header.Get("Cross-Origin-Resource-Policy") != "same-origin" ||
				header.Get("Strict-Transport-Security") == "" {
				t.Fatalf("missing workspace isolation over HTTPS: %d, %v", resp.StatusCode, header)
			}
			framing := "DENY"
			if strings.HasPrefix(route, "/assets/") {
				framing = "SAMEORIGIN"
			}
			if header.Get("X-Frame-Options") != framing || !strings.Contains(header.Get("Content-Security-Policy"), "frame-ancestors") {
				t.Fatalf("unexpected frame policy: %v", header)
			}
		})
	}
	worker, err := server.Client().Head(server.URL + "/assets/worker-test.mjs?coep=1")
	if err != nil {
		t.Fatal(err)
	}
	defer worker.Body.Close()
	if worker.StatusCode != 200 || worker.Header.Get("Cross-Origin-Embedder-Policy") != "require-corp" ||
		!strings.Contains(worker.Header.Get("Content-Security-Policy"), "wasm-unsafe-eval") {
		t.Fatalf("worker response cannot run under workspace isolation: %d, %v", worker.StatusCode, worker.Header)
	}
}

func TestUploadValidation(t *testing.T) {
	a, stop := testApp(t, t.TempDir(), "")
	defer stop()
	a.request("POST", "/uploads?name="+url.QueryEscape("../escape.md"), []byte("bad"), "application/octet-stream", 400, nil)
	a.request("POST", "/uploads?name=bad.exe", []byte("bad"), "application/octet-stream", 415, nil)
	a.request("POST", "/uploads?name=bad.docx", []byte("not a zip"), "application/octet-stream", 415, nil)
	a.request("POST", "/uploads?name=bad.png", []byte("not an image"), "application/octet-stream", 415, nil)
	a.request("POST", "/uploads?name=huge.txt", bytes.Repeat([]byte("x"), 1<<20+1), "application/octet-stream", 413, nil)
	for _, part := range []string{"../outside.xml", "word/media/oversize.xml", "word/_rels/document.xml.rels"} {
		var content bytes.Buffer
		z := zip.NewWriter(&content)
		for name, text := range map[string]string{"[Content_Types].xml": `<Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`, "_rels/.rels": "<Relationships/>", "word/document.xml": "<document/>", part: "<Relationship TargetMode=\"External\" />"} {
			w, err := z.Create(name)
			if err != nil {
				t.Fatal(err)
			}
			if strings.Contains(name, "oversize") {
				text = strings.Repeat("x", 2<<20)
			}
			if _, err = io.WriteString(w, text); err != nil {
				t.Fatal(err)
			}
		}
		if err := z.Close(); err != nil {
			t.Fatal(err)
		}
		a.request("POST", "/uploads?name=bad.docx", content.Bytes(), "application/octet-stream", 415, nil)
	}
}

func TestBrowserOfficeSaveAuthorizationAndRevision(t *testing.T) {
	a, stop := testApp(t, t.TempDir(), "document-test-password")
	defer stop()
	const mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
	original, err := os.ReadFile(filepath.Join("..", "..", "testdata", "plain.docx"))
	if err != nil {
		t.Fatal(err)
	}
	edited, err := os.ReadFile(filepath.Join("..", "..", "testdata", "report.docx"))
	if err != nil {
		t.Fatal(err)
	}
	a.json("POST", "/auth/login", map[string]string{"password": "document-test-password"}, 200, nil)
	doc := a.upload("Office.docx", original)
	path := "/documents/" + doc.ID
	etag := "\"" + doc.Version.ID + "\""
	base := map[string]string{"If-Match": etag}
	a.request("PUT", path+"/office", edited, mime, 428, nil)
	a.request("PUT", path+"/office", edited, mime, 403, map[string]string{"If-Match": etag, "Origin": "https://other.example"})
	a.request("PUT", path+"/office", edited, "application/octet-stream", 415, base)
	a.request("PUT", path+"/office", []byte("not a package"), mime, 415, base)

	result, savedHeaders := a.request("PUT", path+"/office", edited, mime, 200, base)
	saved := decodeResponse[model.Document](t, result)
	if saved.Version.ID == doc.Version.ID || saved.Version.Source != "office" || savedHeaders.Get("ETag") != "\""+saved.Version.ID+"\"" {
		t.Fatalf("unexpected revision: %+v", saved.Version)
	}
	a.request("PUT", path+"/office", original, mime, 409, base)
	a.request("PUT", path+"/office", edited, mime, 200, base)
	for version, want := range map[string][]byte{doc.Version.ID: original, saved.Version.ID: edited} {
		body, _ := a.request("GET", path+"/versions/"+version+"/download", nil, "", 200, nil)
		if !bytes.Equal(body, want) {
			t.Fatal("unexpected bytes in revision", version)
		}
	}
	a.request("POST", "/auth/logout", nil, "", 204, nil)
	a.request("PUT", path+"/office", edited, mime, 401, map[string]string{"If-Match": savedHeaders.Get("ETag")})
}

func TestRealConversionAndPDFTools(t *testing.T) {
	dir := t.TempDir()
	a, stop := testApp(t, dir, "")
	defer func() { stop() }()
	md := a.upload("report.md", []byte("# 报告\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n<script>alert(1)</script>"))
	_, html := a.task(model.TaskRequest{Operation: "md-html", Documents: []string{md.ID}})
	if !bytes.Contains(html, []byte("<table>")) || !bytes.Contains(html, []byte("报告")) || bytes.Contains(html, []byte("<script>")) {
		t.Fatalf("unexpected HTML: %s", html)
	}
	csv := a.upload("data.csv", []byte("metric,value\ncount,5\nname,中文\n"))
	_, xlsx := a.task(model.TaskRequest{Operation: "csv-xlsx", Documents: []string{csv.ID}})
	book, err := excelize.OpenReader(bytes.NewReader(xlsx))
	if err != nil {
		t.Fatal(err)
	}
	if value, err := book.GetCellValue("Sheet1", "B3"); err != nil || value != "中文" {
		t.Fatalf("CSV import: %q %v", value, err)
	}
	book.Close()
	sheet := a.upload("converted.xlsx", xlsx)
	_, delimited := a.task(model.TaskRequest{Operation: "xlsx-csv", Documents: []string{sheet.ID}})
	if !bytes.Contains(delimited, []byte("name,中文")) {
		t.Fatalf("bad CSV: %s", delimited)
	}
	_, archived := a.task(model.TaskRequest{Operation: "md-html", Documents: []string{md.ID, md.ID}})
	z, err := zip.NewReader(bytes.NewReader(archived), int64(len(archived)))
	if err != nil || len(z.File) != 2 {
		t.Fatalf("bad batch archive: %v", err)
	}

	src := a.upload("text.pdf", textPDF())
	scan := a.upload("photo.png", imageFixture(t))
	_, scannedPDF := a.task(model.TaskRequest{Operation: "images-pdf", Documents: []string{scan.ID}})
	imageOnly := a.upload("scan.pdf", scannedPDF)
	task, merged := a.task(model.TaskRequest{Operation: "pdf-merge", Documents: []string{src.ID, imageOnly.ID}})
	assertPDF(t, merged, 2)
	doc := a.upload("merged.pdf", merged)
	_, rotated := a.task(model.TaskRequest{Operation: "pdf-rotate", Documents: []string{doc.ID}, Pages: "2", Rotation: 90})
	assertPDF(t, rotated, 2)
	_, optimized := a.task(model.TaskRequest{Operation: "pdf-compress", Documents: []string{doc.ID}})
	assertPDF(t, optimized, 2)
	_, numbered := a.task(model.TaskRequest{Operation: "pdf-page-numbers", Documents: []string{doc.ID}})
	assertPDF(t, numbered, 2)
	_, split := a.task(model.TaskRequest{Operation: "pdf-split", Documents: []string{doc.ID}})
	archive, err := zip.NewReader(bytes.NewReader(split), int64(len(split)))
	if err != nil || len(archive.File) != 2 {
		t.Fatalf("bad split archive: %v", err)
	}
	for _, entry := range archive.File {
		part, err := entry.Open()
		if err != nil {
			t.Fatal(err)
		}
		value, err := io.ReadAll(part)
		part.Close()
		if err != nil {
			t.Fatal(err)
		}
		assertPDF(t, value, 1)
	}
	_, encrypted := a.task(model.TaskRequest{Operation: "pdf-encrypt", Documents: []string{src.ID}, Password: "temporary-example"})
	secured := a.upload("locked.pdf", encrypted)
	_, decrypted := a.task(model.TaskRequest{Operation: "pdf-decrypt", Documents: []string{secured.ID}, Password: "temporary-example"})
	assertPDF(t, decrypted, 1)
	stop()
	a, stop = testApp(t, dir, "key")
	a.request("GET", "/tasks/"+task.ID+"/result", nil, "", 401, nil)
	a.json("POST", "/auth/login", map[string]string{"password": "key"}, 200, nil)
	res, _ := a.request("GET", "/tasks/"+task.ID+"/result", nil, "", 200, nil)
	assertPDF(t, res, 2)
}

func assertPDF(t *testing.T, data []byte, pages int) {
	t.Helper()
	p := filepath.Join(t.TempDir(), "result.pdf")
	if err := os.WriteFile(p, data, 0600); err != nil {
		t.Fatal(err)
	}
	if err := engine.ValidatePDF(t.Context(), p, ""); err != nil {
		t.Fatal(err)
	}
	count, err := api.PageCountFile(t.Context(), p)
	if err != nil || count != pages {
		t.Fatalf("pages: %d, expected %d, %v", count, pages, err)
	}
}

func imageFixture(t *testing.T) []byte {
	t.Helper()
	im := image.NewRGBA(image.Rect(0, 0, 81, 72))
	for y := range 72 {
		for x := range 81 {
			im.Set(x, y, color.RGBA{uint8(x * 3), uint8(y * 3), 154, 255})
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, im); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func textPDF() []byte {
	content := "BT /F1 18 Tf 72 720 Td (GoDocs editable text) Tj ET\n"
	objects := []string{
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
		"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
		"<< /Length " + strconv.Itoa(len(content)) + " >>\nstream\n" + content + "endstream",
	}
	var doc bytes.Buffer
	doc.WriteString("%PDF-1.4\n")
	offsets := make([]int, 0, len(objects))
	for i, obj := range objects {
		offsets = append(offsets, doc.Len())
		fmt.Fprintf(&doc, "%d 0 obj\n%s\nendobj\n", i+1, obj)
	}
	xref := doc.Len()
	fmt.Fprintf(&doc, "xref\n0 %d\n0000000000 65535 f \n", len(objects)+1)
	for _, offset := range offsets {
		fmt.Fprintf(&doc, "%010d 00000 n \n", offset)
	}
	fmt.Fprintf(&doc, "trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", len(objects)+1, xref)
	return doc.Bytes()
}
