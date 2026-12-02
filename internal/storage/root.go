package storage

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
)

var ErrInUse = errors.New("data directory is already in use")

type Root struct {
	*os.Root
	lock *os.File
	Dir  string
}

func Open(dir string) (*Root, error) {
	dir, err := filepath.Abs(dir)
	if err != nil {
		return nil, err
	}
	if err = os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	canonical, err := filepath.EvalSymlinks(dir)
	if err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(canonical)
	if err != nil {
		return nil, err
	}
	lock, err := root.OpenFile(".lock", os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		root.Close()
		return nil, err
	}
	s := &Root{Root: root, lock: lock, Dir: canonical}
	if err = lockStorage(lock); err != nil {
		s.Close()
		return nil, err
	}
	for _, name := range []string{"documents", "versions", "jobs", "results", "temp", "sessions"} {
		if err = root.Mkdir(name, 0700); err != nil && !errors.Is(err, fs.ErrExist) {
			s.Close()
			return nil, err
		}
		info, err := root.Lstat(name)
		if err != nil || !info.IsDir() {
			s.Close()
			return nil, errors.New("invalid storage directory")
		}
	}
	return s, nil
}

func (s *Root) Close() error { return errors.Join(s.lock.Close(), s.Root.Close()) }

func ID() string {
	var value [16]byte
	rand.Read(value[:])
	return hex.EncodeToString(value[:])
}

func ValidID(value string) bool {
	if len(value) != 32 {
		return false
	}
	for _, c := range value {
		if !('0' <= c && c <= '9' || 'a' <= c && c <= 'f') {
			return false
		}
	}
	return true
}

func AtomicJSON(root *os.Root, path string, value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	temp := filepath.Join(filepath.Dir(path), ".tmp-"+ID())
	f, err := root.OpenFile(temp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(temp)
	_, err = f.Write(data)
	if err == nil {
		err = f.Sync()
	}
	err = errors.Join(err, f.Close())
	if err != nil {
		return err
	}
	return root.Rename(temp, path)
}

func ReadJSON(root *os.Root, path string, value any) error {
	b, err := root.ReadFile(path)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, value)
}
