package service

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/MARETU01/godocs/internal/config"
	"github.com/MARETU01/godocs/internal/engine"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/storage"
)

func TestQueueCancelRetryAndRestart(t *testing.T) {
	root, err := storage.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	docs, err := OpenDocuments(root, 1<<20, 3)
	if err != nil {
		t.Fatal(err)
	}
	registry := engine.New(config.Settings{})
	start := func(workers int) *Tasks {
		t.Helper()
		s, err := OpenTasks(context.Background(), root, docs, registry, workers, 3, time.Second*10, time.Hour)
		if err != nil {
			t.Fatal(err)
		}
		return s
	}
	doc, err := docs.Create(t.Context(), "queued.md", "", strings.NewReader("# Pinned version"))
	if err != nil {
		t.Fatal(err)
	}
	s := start(0)
	defer func() { s.Close() }()
	task, err := s.Submit(model.TaskRequest{Operation: "md-html", Documents: []string{doc.ID}})
	if err != nil {
		t.Fatal(err)
	}
	if err := s.Cancel(task.ID); err != nil {
		t.Fatal(err)
	}
	cancelled, _, err := s.Get(task.ID)
	if err != nil || cancelled.Status != model.Cancelled {
		t.Fatalf("cancelled task: %v %v", cancelled.Status, err)
	}
	if err := s.Retry(task.ID, ""); err != nil {
		t.Fatal(err)
	}
	if err := docs.Delete(doc.ID); err != nil {
		t.Fatal(err)
	}
	s.Close()
	s = start(1)
	deadline := time.After(10 * time.Second)
	for {
		got, changed, err := s.Get(task.ID)
		if err != nil {
			t.Fatal(err)
		}
		switch got.Status {
		case model.Succeeded:
			data, err := root.ReadFile(resultPath(task.ID))
			if err != nil || !strings.Contains(string(data), "Pinned version") {
				t.Fatal("pinned input did not survive deletion and restart")
			}
			return
		case model.Failed, model.Cancelled, model.Interrupted:
			t.Fatalf("task did not resume: %s %s", got.Status, got.Error)
		}
		select {
		case <-changed:
		case <-deadline:
			t.Fatal("queued task did not finish")
		}
	}
}

func BenchmarkTextSaveParallel(b *testing.B) {
	root, err := storage.Open(b.TempDir())
	if err != nil {
		b.Fatal(err)
	}
	defer root.Close()
	docs, err := OpenDocuments(root, 1<<20, 2)
	if err != nil {
		b.Fatal(err)
	}
	doc, err := docs.Create(b.Context(), "bench.md", "", strings.NewReader(""))
	if err != nil {
		b.Fatal(err)
	}
	payload := strings.Repeat("GoDocs benchmark document.\n", 2048)
	b.SetBytes(int64(len(payload)))
	b.ReportAllocs()
	b.RunParallel(func(pb *testing.PB) {
		for pb.Next() {
			current, err := docs.Get(doc.ID)
			if err != nil {
				b.Error(err)
				return
			}
			body := fmt.Sprintf("%s\n%s", payload, current.Version.ID)
			_, err = docs.Save(b.Context(), doc.ID, current.Version.ID, "bench", strings.NewReader(body), true)
			if err != nil && err != ErrConflict && err != ErrBusy {
				b.Error(err)
				return
			}
		}
	})
}
