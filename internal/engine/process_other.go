//go:build !linux

package engine

import "os/exec"

func configureProcess(*exec.Cmd) {}
func sandboxAvailable() bool     { return true }
func SandboxExec([]string) error { return ErrUnavailable }
