//go:build !linux

package engine

import "os/exec"

func configureProcess(*exec.Cmd) {}
func sandboxAvailable() bool     { return true }
func cleanupOfficeIPC(string)    {}
func SandboxExec([]string) error { return ErrUnavailable }
