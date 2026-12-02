package engine

import (
	"crypto/md5"
	"encoding/binary"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"syscall"
	"unicode/utf16"
	"unsafe"

	"golang.org/x/sys/unix"
)

func configureProcess(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true, Pdeathsig: syscall.SIGKILL}
	cmd.Cancel = func() error {
		err := syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
		if errors.Is(err, syscall.ESRCH) {
			return os.ErrProcessDone
		}
		return err
	}
}

func sandboxAvailable() bool {
	abi, _, errno := unix.Syscall(unix.SYS_LANDLOCK_CREATE_RULESET, 0, 0, unix.LANDLOCK_CREATE_RULESET_VERSION)
	return errno == 0 && abi >= 3 && (runtime.GOARCH == "amd64" || runtime.GOARCH == "arm64")
}

func cleanupOfficeIPC(profile string) {
	path := filepath.Join("/tmp", officeSocketName(profile, os.Geteuid()))
	var info unix.Stat_t
	if err := unix.Lstat(path, &info); err == nil && info.Mode&unix.S_IFMT == unix.S_IFSOCK && info.Uid == uint32(os.Geteuid()) {
		_ = os.Remove(path)
	}
}

// LibreOffice derives the local IPC filename from a UTF-16 profile URL.
// The digest matches its naming convention and is independent of authentication.
func officeSocketName(profile string, uid int) string {
	units := utf16.Encode([]rune(profile))
	data := make([]byte, len(units)*2)
	for i, unit := range units {
		binary.LittleEndian.PutUint16(data[i*2:], unit)
	}
	digest := md5.Sum(data)
	name := []byte(fmt.Sprintf("OSL_PIPE_%d_SingleOfficeIPC_", uid))
	for _, value := range digest {
		name = strconv.AppendUint(name, uint64(value), 16)
	}
	return string(name)
}

// SandboxExec applies limits to a short-lived converter process before replacing it.
func SandboxExec(args []string) error {
	if len(args) == 0 {
		return ErrOptions
	}
	for _, lim := range []struct {
		kind int
		size uint64
	}{
		{unix.RLIMIT_FSIZE, uint64(MaxOutput)},
		{unix.RLIMIT_AS, 3 << 30},
		{unix.RLIMIT_NOFILE, 128},
		{unix.RLIMIT_CORE, 0},
		{unix.RLIMIT_CPU, 1800},
	} {
		if err := unix.Setrlimit(lim.kind, &unix.Rlimit{Cur: lim.size, Max: lim.size}); err != nil {
			return fmt.Errorf("set resource limit %d: %w", lim.kind, err)
		}
	}
	runtime.LockOSThread()
	if err := unix.Prctl(unix.PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0); err != nil {
		return err
	}
	if err := restrictFiles(args[0]); err != nil {
		return fmt.Errorf("apply filesystem policy: %w", err)
	}
	// Local sockets are needed by LibreOffice. Internet sockets and io_uring
	// are forbidden, and the filter is inherited by subprocesses.
	deny := uint32(unix.SECCOMP_RET_ERRNO) | uint32(unix.EPERM)
	load := uint16(unix.BPF_LD | unix.BPF_W | unix.BPF_ABS)
	eq := uint16(unix.BPF_JMP | unix.BPF_JEQ | unix.BPF_K)
	ret := uint16(unix.BPF_RET | unix.BPF_K)
	allow := uint32(unix.SECCOMP_RET_ALLOW)
	var arch uint32
	switch runtime.GOARCH {
	case "amd64":
		arch = unix.AUDIT_ARCH_X86_64
	case "arm64":
		arch = unix.AUDIT_ARCH_AARCH64
	default:
		return ErrUnavailable
	}
	filter := []unix.SockFilter{
		{Code: load, K: 4},
		{Code: eq, Jt: 1, K: arch},
		{Code: ret, K: unix.SECCOMP_RET_KILL_PROCESS},
		{Code: load, K: 0},
		{Code: unix.BPF_ALU | unix.BPF_AND | unix.BPF_K, K: 0x3fffffff},
		{Code: eq, Jf: 1, K: uint32(unix.SYS_IO_URING_SETUP)},
		{Code: ret, K: deny},
		{Code: eq, Jf: 4, K: uint32(unix.SYS_SOCKET)},
		{Code: load, K: 16},
		{Code: eq, Jf: 1, K: unix.AF_UNIX},
		{Code: ret, K: allow},
		{Code: ret, K: deny},
		{Code: ret, K: allow},
	}
	p := unix.SockFprog{Len: uint16(len(filter)), Filter: &filter[0]}
	_, _, errno := unix.Syscall(unix.SYS_SECCOMP, unix.SECCOMP_SET_MODE_FILTER, 0, uintptr(unsafe.Pointer(&p)))
	runtime.KeepAlive(filter)
	if errno != 0 {
		return fmt.Errorf("apply socket policy: %w", errno)
	}
	return unix.Exec(args[0], args, os.Environ())
}

func restrictFiles(program string) error {
	read := uint64(unix.LANDLOCK_ACCESS_FS_READ_FILE | unix.LANDLOCK_ACCESS_FS_READ_DIR)
	write := uint64(unix.LANDLOCK_ACCESS_FS_WRITE_FILE | unix.LANDLOCK_ACCESS_FS_TRUNCATE |
		unix.LANDLOCK_ACCESS_FS_REMOVE_DIR | unix.LANDLOCK_ACCESS_FS_REMOVE_FILE |
		unix.LANDLOCK_ACCESS_FS_MAKE_DIR | unix.LANDLOCK_ACCESS_FS_MAKE_REG |
		unix.LANDLOCK_ACCESS_FS_MAKE_SOCK | unix.LANDLOCK_ACCESS_FS_MAKE_SYM | unix.LANDLOCK_ACCESS_FS_REFER)
	allowed := read | write | unix.LANDLOCK_ACCESS_FS_EXECUTE | unix.LANDLOCK_ACCESS_FS_MAKE_BLOCK |
		unix.LANDLOCK_ACCESS_FS_MAKE_CHAR | unix.LANDLOCK_ACCESS_FS_MAKE_FIFO
	abi, _, errno := unix.Syscall(unix.SYS_LANDLOCK_CREATE_RULESET, 0, 0, unix.LANDLOCK_CREATE_RULESET_VERSION)
	if errno != 0 || abi < 3 {
		return ErrUnavailable
	}
	fd, _, errno := unix.Syscall(unix.SYS_LANDLOCK_CREATE_RULESET, uintptr(unsafe.Pointer(&allowed)), unsafe.Sizeof(allowed), 0)
	runtime.KeepAlive(allowed)
	if errno != 0 {
		return errno
	}
	defer unix.Close(int(fd))
	add := func(name string, access uint64) error {
		file, err := unix.Open(name, unix.O_PATH|unix.O_CLOEXEC, 0)
		if err != nil {
			return err
		}
		defer unix.Close(file)
		var stat unix.Stat_t
		if err := unix.Fstat(file, &stat); err != nil {
			return err
		}
		if stat.Mode&unix.S_IFMT != unix.S_IFDIR {
			access &= unix.LANDLOCK_ACCESS_FS_READ_FILE | unix.LANDLOCK_ACCESS_FS_WRITE_FILE | unix.LANDLOCK_ACCESS_FS_TRUNCATE | unix.LANDLOCK_ACCESS_FS_EXECUTE
		}
		rule := struct {
			Access uint64
			Parent int32
		}{access, int32(file)}
		_, _, errno := unix.Syscall6(unix.SYS_LANDLOCK_ADD_RULE, fd, unix.LANDLOCK_RULE_PATH_BENEATH, uintptr(unsafe.Pointer(&rule)), 0, 0, 0)
		runtime.KeepAlive(rule)
		if errno != 0 {
			return errno
		}
		return nil
	}
	work, err := os.Getwd()
	if err != nil {
		return err
	}
	if err := add(work, read|write); err != nil {
		return err
	}
	for _, name := range []string{"/usr", "/bin", "/lib", "/lib64", "/opt", "/etc/fonts", "/etc/ld.so.cache", "/etc/passwd", "/etc/localtime", "/proc/self", "/dev/urandom", "/dev/random"} {
		if err := add(name, read|unix.LANDLOCK_ACCESS_FS_EXECUTE); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	// Debian places LibreOffice bootstrap settings outside /usr.
	if err := add("/etc/libreoffice", read); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	for _, name := range []string{"/etc/group", "/etc/nsswitch.conf", "/var/cache/fontconfig", "/proc/filesystems", "/proc/stat", "/sys/devices/system/cpu/online"} {
		if err := add(name, read); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	if err := add("/dev/null", read|unix.LANDLOCK_ACCESS_FS_WRITE_FILE); err != nil {
		return err
	}
	// LibreOffice starts a local IPC pipe under /tmp. Permit socket entries
	// there without granting access to regular files or directories.
	if err := add("/tmp", unix.LANDLOCK_ACCESS_FS_MAKE_SOCK); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if err := add(program, read|unix.LANDLOCK_ACCESS_FS_EXECUTE); err != nil {
		return err
	}
	if data := os.Getenv("TESSDATA_PREFIX"); filepath.IsAbs(data) && filepath.Clean(data) != "/" {
		if err := add(data, read); err != nil {
			return err
		}
	}
	_, _, errno = unix.Syscall(unix.SYS_LANDLOCK_RESTRICT_SELF, fd, 0, 0)
	if errno != 0 {
		return errno
	}
	return nil
}
