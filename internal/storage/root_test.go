package storage

import (
	"errors"
	"testing"
)

func TestStorageDirectoryExclusive(t *testing.T) {
	dir := t.TempDir()
	a, err := Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	b, err := Open(dir)
	if b != nil {
		b.Close()
	}
	if !errors.Is(err, ErrInUse) {
		t.Fatalf("expected exclusive storage lock, got %v", err)
	}
	if err := a.Close(); err != nil {
		t.Fatal(err)
	}
	b, err = Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer b.Close()
	if _, err := b.Open("../outside.txt"); err == nil {
		t.Fatal("directory escape permitted")
	}
}
