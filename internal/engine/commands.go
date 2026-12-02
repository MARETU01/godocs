package engine

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"

	"github.com/MARETU01/godocs/internal/format"
)

type commands struct{ office, pandoc, text, raster, ocr string }

var errOfficeRestart = errors.New("LibreOffice requires a profile restart")

func runCommand(ctx context.Context, work, program string, args ...string) error {
	if program == "" {
		return ErrUnavailable
	}
	command := program
	if runtime.GOOS == "linux" {
		self, err := os.Executable()
		if err != nil {
			return err
		}
		command = self
		args = append([]string{"sandbox-exec", program}, args...)
	}
	cmd := exec.CommandContext(ctx, command, args...)
	configureProcess(cmd)
	cmd.WaitDelay = 2 * time.Second
	cmd.Dir = work
	cmd.Env = []string{"HOME=" + work, "USERPROFILE=" + work, "TMPDIR=" + work, "TMP=" + work, "TEMP=" + work,
		"PATH=" + os.Getenv("PATH"), "SYSTEMROOT=" + os.Getenv("SYSTEMROOT"), "LANG=C.UTF-8", "LC_ALL=C.UTF-8", "OMP_THREAD_LIMIT=2"}
	if runtime.GOOS == "windows" {
		cmd.Env = append(cmd.Env, "APPDATA="+work, "LOCALAPPDATA="+work, "PROGRAMDATA="+os.Getenv("PROGRAMDATA"), "WINDIR="+os.Getenv("WINDIR"))
	}
	if runtime.GOOS == "linux" {
		cmd.Env = append(cmd.Env, "GOMAXPROCS=1", "OSL_SOCKET_PATH=.")
	}
	if prefix := os.Getenv("TESSDATA_PREFIX"); prefix != "" {
		cmd.Env = append(cmd.Env, "TESSDATA_PREFIX="+prefix)
	}
	if err := runProcess(cmd); err != nil {
		if cause := ctx.Err(); cause != nil {
			return cause
		}
		var exit *exec.ExitError
		// LibreOffice's launcher retries the native binary on this status.
		if runtime.GOOS == "linux" && filepath.Base(program) == "soffice.bin" && errors.As(err, &exit) && exit.ExitCode() == 81 {
			return errOfficeRestart
		}
		return ErrProcessing
	}
	return nil
}

func (t commands) officeConvert(target string) func(context.Context, Run) error {
	return func(ctx context.Context, r Run) error {
		source := r.Files[0]
		ext := format.Extension(source)
		if ext == "md" || ext == "html" || ext == "htm" {
			source = filepath.Join(r.Work, "print-source.html")
			if ext == "md" {
				preview := r
				preview.Output = source
				if err := markdownHTML(ctx, preview); err != nil {
					return err
				}
			} else {
				raw, err := readLimited(r.Files[0], maxText)
				if err != nil {
					return err
				}
				safe, err := safeHTML(raw)
				if err != nil {
					return err
				}
				if err = os.WriteFile(source, safe, 0600); err != nil {
					return err
				}
			}
		}
		profile := filepath.Join(r.Work, "office-profile")
		if err := os.MkdirAll(filepath.Join(profile, "user"), 0700); err != nil {
			return err
		}
		const policy = `<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop><prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop></item></oor:items>`
		if err := os.WriteFile(filepath.Join(profile, "user", "registrymodifications.xcu"), []byte(policy), 0600); err != nil {
			return err
		}
		profilePath := filepath.ToSlash(profile)
		if !strings.HasPrefix(profilePath, "/") {
			profilePath = "/" + profilePath
		}
		profileURL := url.URL{Scheme: "file", Path: profilePath}
		dir, err := os.MkdirTemp(r.Work, "office-out-")
		if err != nil {
			return err
		}
		filter := target
		if target == "txt" {
			filter = "txt:Text (encoded):UTF8"
		}
		profileAddress := profileURL.String()
		for range 2 {
			err = runCommand(ctx, r.Work, t.office, "-env:UserInstallation="+profileAddress, "--headless", "--nologo", "--nodefault", "--nolockcheck", "--norestore", "--convert-to", filter, "--outdir", dir, source)
			cleanupOfficeIPC(profileAddress)
			if !errors.Is(err, errOfficeRestart) {
				break
			}
		}
		if err != nil {
			return err
		}
		produced := filepath.Join(dir, strings.TrimSuffix(filepath.Base(source), filepath.Ext(source))+"."+target)
		if err = os.Rename(produced, r.Output); err != nil {
			return ErrProcessing
		}
		return nil
	}
}

func (t commands) pandocConvert(from, to string) func(context.Context, Run) error {
	return func(ctx context.Context, r Run) error {
		source := r.Files[0]
		if from == "html" {
			raw, err := readLimited(source, maxText)
			if err != nil {
				return err
			}
			safe, err := safeHTML(raw)
			if err != nil {
				return err
			}
			source = filepath.Join(r.Work, "sanitized.html")
			if err = os.WriteFile(source, safe, 0600); err != nil {
				return err
			}
		}
		input, output := from, to
		if from == "md" {
			input = "markdown-raw_html-raw_tex-raw_attribute"
		}
		if to == "md" {
			output = "gfm"
		}
		if to == "epub" {
			output = "epub3"
		}
		if err := runCommand(ctx, r.Work, t.pandoc, "--sandbox", "--from", input, "--to", output, "--output", r.Output, source); err != nil {
			return err
		}
		if to == "html" {
			raw, err := readLimited(r.Output, maxText)
			if err != nil {
				return err
			}
			safe, err := safeHTML(raw)
			if err != nil {
				return err
			}
			return os.WriteFile(r.Output, safe, 0600)
		}
		return nil
	}
}

func (t commands) extractText(ctx context.Context, r Run) ([]byte, error) {
	file := filepath.Join(r.Work, "pdf-text.txt")
	r.Stage("extracting")
	if err := runCommand(ctx, r.Work, t.text, "-enc", "UTF-8", "-layout", "-l", "101", r.Files[0], file); err != nil {
		return nil, err
	}
	b, err := readLimited(file, maxText)
	if err != nil {
		return nil, err
	}
	if bytes.Count(b, []byte{12}) > 100 {
		return nil, ErrOutputLimit
	}
	return b, nil
}

func (t commands) pdfText(target string) func(context.Context, Run) error {
	return func(ctx context.Context, r Run) error {
		b, err := t.extractText(ctx, r)
		if err != nil {
			return err
		}
		value := strings.TrimSpace(strings.ReplaceAll(string(b), "\f", "\n\n"))
		if value == "" {
			return ErrNoText
		}
		if target == "md" {
			value = "~~~text\n" + strings.ReplaceAll(value, "~~~", "~ ~ ~") + "\n~~~"
		}
		return os.WriteFile(r.Output, []byte(value+"\n"), 0600)
	}
}

func (t commands) pdfWord(languages []string) func(context.Context, Run) error {
	return func(ctx context.Context, r Run) error {
		b, err := t.extractText(ctx, r)
		if err != nil {
			return err
		}
		pages := strings.Split(strings.TrimSuffix(string(b), "\f"), "\f")
		var lines []string
		for i, p := range pages {
			if strings.TrimSpace(p) == "" && t.ocr != "" && t.raster != "" && len(languages) > 0 {
				image, err := t.rasterPage(ctx, r, i+1)
				if err != nil {
					return err
				}
				p, err = t.ocrImage(ctx, r, image, languages[0])
				if err != nil {
					return err
				}
			}
			lines = append(lines, strings.Split(strings.TrimRight(p, "\r\n"), "\n")...)
			lines = append(lines, "")
		}
		if strings.TrimSpace(strings.Join(lines, "")) == "" {
			return ErrNoText
		}
		return writeWord(r.Output, lines)
	}
}

func writeWord(file string, lines []string) error {
	reader, err := format.Word(lines)
	if err != nil {
		return err
	}
	f, err := os.OpenFile(file, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	_, err = io.Copy(f, reader)
	return errors.Join(err, f.Close())
}

func (t commands) rasterPage(ctx context.Context, r Run, page int) (string, error) {
	r.Stage("rendering")
	prefix := filepath.Join(r.Work, "ocr-page")
	num := strconv.Itoa(page)
	if err := runCommand(ctx, r.Work, t.raster, "-f", num, "-l", num, "-singlefile", "-scale-to", "2600", "-png", r.Files[0], prefix); err != nil {
		return "", err
	}
	return prefix + ".png", nil
}

func (t commands) pdfImages(ext string, office bool) func(context.Context, Run) error {
	return func(ctx context.Context, r Run) error {
		pdf := r.Files[0]
		if office {
			pdf = filepath.Join(r.Work, "slides.pdf")
			intermediate := r
			intermediate.Output = pdf
			if err := t.officeConvert("pdf")(ctx, intermediate); err != nil {
				return err
			}
		}
		count, err := pdfPageCount(ctx, pdf)
		if err != nil {
			return err
		}
		start, end := 1, count
		if r.Request.Pages != "" {
			a, b, ranged := strings.Cut(r.Request.Pages, "-")
			start, _ = strconv.Atoi(a)
			end = start
			if ranged {
				end, _ = strconv.Atoi(b)
			}
		}
		if start > end || end > count || end-start >= 100 {
			return ErrOptions
		}
		dpi := r.Request.DPI
		if dpi == 0 {
			dpi = 144
		}
		flag := "-png"
		if ext == "jpg" {
			flag = "-jpeg"
		}
		r.Stage("rendering")
		if err := runCommand(ctx, r.Work, t.raster, "-f", strconv.Itoa(start), "-l", strconv.Itoa(end), "-r", strconv.Itoa(dpi), "-scale-to", "4200", flag, pdf, filepath.Join(r.Work, "page")); err != nil {
			return err
		}
		files, err := filepath.Glob(filepath.Join(r.Work, "page-*."+ext))
		if err != nil || len(files) != end-start+1 {
			return ErrProcessing
		}
		for _, name := range files {
			f, err := os.Open(name)
			if err != nil {
				return err
			}
			info, err := f.Stat()
			if err == nil {
				err = format.Validate(f, ext, info.Size())
			}
			f.Close()
			if err != nil {
				return err
			}
		}
		r.Stage("packaging")
		return archivePaths(ctx, r.Output, files)
	}
}

func (t commands) ocrImage(ctx context.Context, r Run, image, language string) (string, error) {
	r.Stage("recognizing")
	prefix := filepath.Join(r.Work, "ocr-result")
	if err := runCommand(ctx, r.Work, t.ocr, "-l", language, image, prefix); err != nil {
		return "", err
	}
	b, err := readLimited(prefix+".txt", maxText)
	return strings.TrimSpace(string(b)), err
}

func (t commands) ocrRun(target string, pdf bool) func(context.Context, Run) error {
	return func(ctx context.Context, r Run) error {
		language := r.Request.Language
		if language == "" {
			return ErrOptions
		}
		var all []string
		if pdf {
			count, err := pdfPageCount(ctx, r.Files[0])
			if err != nil {
				return err
			}
			if count > 100 {
				return ErrOutputLimit
			}
			for i := 1; i <= count; i++ {
				image, err := t.rasterPage(ctx, r, i)
				if err != nil {
					return err
				}
				value, err := t.ocrImage(ctx, r, image, language)
				if err != nil {
					return err
				}
				all = append(all, value)
			}
		} else {
			value, err := t.ocrImage(ctx, r, r.Files[0], language)
			if err != nil {
				return err
			}
			all = append(all, value)
		}
		value := strings.Join(all, "\n\n")
		if strings.TrimSpace(value) == "" {
			return ErrNoText
		}
		if len(value) > maxText {
			return ErrOutputLimit
		}
		if target == "docx" {
			return writeWord(r.Output, strings.Split(value, "\n"))
		}
		return os.WriteFile(r.Output, []byte(fmt.Sprintln(value)), 0600)
	}
}
