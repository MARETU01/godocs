package config

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"
)

func TestOfficeKeyInitialization(t *testing.T) {
	path := filepath.Join(t.TempDir(), "jwt")
	keys := make(chan string, 12)
	var group sync.WaitGroup
	for range cap(keys) {
		group.Go(func() {
			key, err := InitializeOfficeKey(path, "")
			if err != nil {
				t.Error(err)
			}
			keys <- key
		})
	}
	group.Wait()
	close(keys)
	stable, err := InitializeOfficeKey(path, "")
	if err != nil || len(stable) != 64 {
		t.Fatalf("failed to load the persisted key: %v", err)
	}
	for key := range keys {
		if key != stable {
			t.Fatal("concurrent initialization returned a different key")
		}
	}
	if _, err := InitializeOfficeKey(path, strings.Repeat("x", 40)); err == nil {
		t.Fatal("unexpected silent rotation")
	}
	if runtime.GOOS != "windows" {
		if err := os.Chmod(path, 0644); err != nil {
			t.Fatal(err)
		}
		if _, err := InitializeOfficeKey(path, ""); err == nil {
			t.Fatal("accepted broad key permissions")
		}
		if err := os.Chmod(path, 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(path, []byte("bad\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := InitializeOfficeKey(path, ""); err == nil {
		t.Fatal("accepted a damaged key")
	}
	legacy := strings.Repeat("ABC123", 10)
	migrated := filepath.Join(t.TempDir(), "jwt")
	if got, err := InitializeOfficeKey(migrated, legacy); err != nil || got != legacy {
		t.Fatalf("migration failed: %v", err)
	}
	if got, err := InitializeOfficeKey(migrated, ""); err != nil || got != legacy {
		t.Fatalf("migration was not persisted: %v", err)
	}
}
