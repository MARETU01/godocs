package config

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"strings"
)

const maxOfficeKey = 1024

func ReadOfficeKey(path string) (string, error) {
	root, err := os.OpenRoot(filepath.Dir(path))
	if err != nil {
		return "", err
	}
	defer root.Close()
	return readOfficeKey(root, filepath.Base(path))
}

func readOfficeKey(root *os.Root, name string) (string, error) {
	info, err := root.Lstat(name)
	if err != nil {
		return "", err
	}
	if !info.Mode().IsRegular() || runtime.GOOS != "windows" && info.Mode().Perm()&0077 != 0 {
		return "", errors.New("ONLYOFFICE key must be a private regular file")
	}
	f, err := root.Open(name)
	if err != nil {
		return "", err
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(opened, info) {
		return "", errors.New("ONLYOFFICE key changed while opening it")
	}
	data, err := io.ReadAll(io.LimitReader(f, maxOfficeKey+2))
	if err != nil {
		return "", err
	}
	key := strings.TrimSuffix(strings.TrimSuffix(string(data), "\n"), "\r")
	if !validOfficeKey(key) {
		return "", errors.New("invalid ONLYOFFICE key contents")
	}
	return key, nil
}

func validOfficeKey(key string) bool {
	if len(key) < 32 || len(key) > maxOfficeKey {
		return false
	}
	for _, c := range key {
		// Docs' official entrypoint embeds JWT_SECRET in a quoted JS expression.
		if c < 33 || c > 126 || c == '\'' || c == '\\' {
			return false
		}
	}
	return true
}

// InitializeOfficeKey publishes a completely written key without replacing an
// existing one, including when two processes initialize the same shared mount.
func InitializeOfficeKey(path, supplied string) (string, error) {
	if supplied != "" && !validOfficeKey(supplied) {
		return "", errors.New("managed ONLYOFFICE key must contain 32–1024 safe printable ASCII bytes")
	}
	root, err := os.OpenRoot(filepath.Dir(path))
	if err != nil {
		return "", err
	}
	defer root.Close()
	name := filepath.Base(path)
	existing := func() (string, error) {
		key, err := readOfficeKey(root, name)
		if err == nil && supplied != "" && key != supplied {
			return "", errors.New("configured ONLYOFFICE key differs from the persisted key; follow the documented rotation procedure")
		}
		return key, err
	}
	if key, err := existing(); !errors.Is(err, fs.ErrNotExist) {
		return key, err
	}
	temp := ".office-key-" + rand.Text()
	f, err := root.OpenFile(temp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return "", err
	}
	defer root.Remove(temp)
	key := supplied
	if key == "" {
		var random [32]byte
		rand.Read(random[:])
		key = hex.EncodeToString(random[:])
	}
	_, err = f.WriteString(key + "\n")
	if err == nil {
		err = f.Sync()
	}
	if err = errors.Join(err, f.Close()); err != nil {
		return "", err
	}
	if err := root.Link(temp, name); err != nil {
		if errors.Is(err, fs.ErrExist) {
			return existing()
		}
		return "", err
	}
	if runtime.GOOS == "linux" {
		dir, err := root.Open(".")
		if err != nil {
			return "", err
		}
		if err := errors.Join(dir.Sync(), dir.Close()); err != nil {
			return "", err
		}
	}
	return key, nil
}
