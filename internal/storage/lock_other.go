//go:build !linux && !darwin && !freebsd && !windows

package storage

import (
	"errors"
	"os"
)

func lockStorage(*os.File) error {
	return errors.New("storage locking is unsupported on this platform")
}
