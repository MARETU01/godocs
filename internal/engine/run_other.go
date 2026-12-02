//go:build !windows

package engine

import "os/exec"

func runProcess(cmd *exec.Cmd) error { return cmd.Run() }
