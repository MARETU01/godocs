package service

import (
	"archive/zip"
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/MARETU01/godocs/internal/engine"
	"github.com/MARETU01/godocs/internal/format"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/storage"
)

type taskRecord struct {
	task     model.Task
	changed  chan struct{}
	cancel   context.CancelFunc
	password string
	attempt  uint64
}

type queuedJob struct {
	id      string
	attempt uint64
}

type Tasks struct {
	root              *storage.Root
	docs              *Documents
	registry          *engine.Registry
	ctx               context.Context
	stop              context.CancelFunc
	queue             chan queuedJob
	mu                sync.Mutex
	items             map[string]*taskRecord
	wg                sync.WaitGroup
	timeout, lifetime time.Duration
}

func OpenTasks(ctx context.Context, root *storage.Root, docs *Documents, registry *engine.Registry, workers, capacity int, timeout, lifetime time.Duration) (*Tasks, error) {
	ctx, stop := context.WithCancel(ctx)
	s := &Tasks{root: root, docs: docs, registry: registry, ctx: ctx, stop: stop, queue: make(chan queuedJob, capacity), items: map[string]*taskRecord{}, timeout: timeout, lifetime: lifetime}
	if err := s.recover(); err != nil {
		stop()
		return nil, err
	}
	for range workers {
		s.wg.Go(s.worker)
	}
	s.wg.Go(s.maintain)
	return s, nil
}

func jobDir(id string) string     { return "jobs/" + id }
func recordPath(id string) string { return jobDir(id) + "/task.json" }
func resultPath(id string) string { return "results/" + id }
func inputPath(id string, i int, ext string) string {
	return fmt.Sprintf("%s/input-%02d.%s", jobDir(id), i+1, ext)
}

func (s *Tasks) recover() error {
	temp, err := fs.ReadDir(s.root.FS(), "temp")
	if err != nil {
		return err
	}
	for _, entry := range temp {
		if strings.HasPrefix(entry.Name(), "job-") {
			if err = s.root.RemoveAll("temp/" + entry.Name()); err != nil {
				return err
			}
		}
	}
	items, err := fs.ReadDir(s.root.FS(), "jobs")
	if err != nil {
		return err
	}
	for _, item := range items {
		id := item.Name()
		if !item.IsDir() || !storage.ValidID(id) {
			continue
		}
		var task model.Task
		err := storage.ReadJSON(s.root.Root, recordPath(id), &task)
		if errors.Is(err, fs.ErrNotExist) {
			if err = s.root.RemoveAll(jobDir(id)); err != nil {
				return err
			}
			continue
		}
		if err != nil {
			return err
		}
		if task.ID != id {
			return errors.New("invalid task record")
		}
		if task.Expires != nil && task.Expires.Before(time.Now()) {
			_ = s.root.Remove(resultPath(id))
			if err = s.root.RemoveAll(jobDir(id)); err != nil {
				return err
			}
			continue
		}
		record := &taskRecord{task: task, changed: make(chan struct{})}
		s.items[id] = record
		switch task.Status {
		case model.Running:
			if err = s.transition(record, model.Interrupted, "finished", "interrupted"); err != nil {
				return err
			}
		case model.Queued:
			if task.NeedsPassword || len(s.queue) == cap(s.queue) {
				if err = s.transition(record, model.Interrupted, "finished", "interrupted"); err != nil {
					return err
				}
			} else {
				s.enqueue(record)
			}
		case model.Succeeded:
			info, err := s.root.Lstat(resultPath(id))
			if err != nil || !info.Mode().IsRegular() || info.Size() != task.Size {
				if err = s.transition(record, model.Interrupted, "finished", "missingResult"); err != nil {
					return err
				}
			}
		}
		if record.task.Status != model.Succeeded {
			_ = s.root.Remove(resultPath(id))
		}
	}
	return nil
}

func (s *Tasks) Close() { s.stop(); s.wg.Wait() }

func (s *Tasks) put(r *taskRecord, task model.Task) error {
	if err := storage.AtomicJSON(s.root.Root, recordPath(task.ID), task); err != nil {
		return err
	}
	r.task = task
	close(r.changed)
	r.changed = make(chan struct{})
	return nil
}

func (s *Tasks) transition(r *taskRecord, status, stage, code string) error {
	task := r.task
	now := time.Now().UTC()
	task.Status, task.Stage, task.Error, task.Updated = status, stage, code, now
	if status == model.Queued || status == model.Running {
		task.Expires = nil
	} else {
		exp := now.Add(s.lifetime)
		task.Expires = &exp
	}
	return s.put(r, task)
}

func (s *Tasks) Submit(req model.TaskRequest) (model.Task, error) {
	converter, err := s.registry.Validate(req)
	if err != nil {
		return model.Task{}, err
	}
	if s.ctx.Err() != nil {
		return model.Task{}, ErrBusy
	}
	o := converter.Operation()
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.queue) >= cap(s.queue) || len(s.items) >= 1000 {
		return model.Task{}, ErrBusy
	}
	id := storage.ID()
	if err := s.root.Mkdir(jobDir(id), 0700); err != nil {
		return model.Task{}, err
	}
	success := false
	defer func() {
		if !success {
			_ = s.root.RemoveAll(jobDir(id))
		}
	}()
	inputs := make([]model.Input, 0, len(req.Documents))
	var total int64
	for i, idDoc := range req.Documents {
		doc, err := s.docs.Get(idDoc)
		if err != nil {
			return model.Task{}, err
		}
		if !slices.Contains(o.Inputs, doc.Format) {
			return model.Task{}, ErrInvalid
		}
		target := inputPath(id, i, doc.Format)
		input, err := s.docs.Pin(idDoc, target)
		if err != nil {
			return model.Task{}, err
		}
		info, err := s.root.Stat(target)
		if err != nil {
			return model.Task{}, err
		}
		total += info.Size()
		if total > engine.MaxOutput {
			return model.Task{}, ErrLimit
		}
		inputs = append(inputs, input)
	}
	password := req.Password
	req.Password = ""
	req.Documents = slices.Clone(req.Documents)
	at := time.Now().UTC()
	task := model.Task{ID: id, Operation: o.ID, Status: model.Queued, Stage: "waiting", Created: at, Updated: at, Inputs: inputs, Request: req, NeedsPassword: password != ""}
	record := &taskRecord{changed: make(chan struct{}), password: password}
	if err = s.put(record, task); err != nil {
		return model.Task{}, err
	}
	s.items[id] = record
	s.enqueue(record)
	success = true
	return task, nil
}

func (s *Tasks) Get(id string) (model.Task, <-chan struct{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	r := s.items[id]
	if r == nil {
		return model.Task{}, nil, ErrNotFound
	}
	return r.task, r.changed, nil
}

func (s *Tasks) List(offset, limit int) ([]model.Task, int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	tasks := make([]model.Task, 0, len(s.items))
	for _, r := range s.items {
		tasks = append(tasks, r.task)
	}
	slices.SortFunc(tasks, func(a, b model.Task) int { return b.Created.Compare(a.Created) })
	total := len(tasks)
	start := min(total, offset)
	return tasks[start:min(start+limit, total)], total
}

func (s *Tasks) Cancel(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	r := s.items[id]
	if r == nil {
		return ErrNotFound
	}
	switch r.task.Status {
	case model.Queued:
		if err := s.transition(r, model.Cancelled, "finished", ""); err != nil {
			return err
		}
		// A worker may already have received the entry. It also checks
		// the attempt number before starting work.
		n := len(s.queue)
		for range n {
			select {
			case next := <-s.queue:
				if next.id != id {
					s.queue <- next
				}
			default:
			}
		}
		r.password = ""
		return nil
	case model.Running:
		if r.cancel != nil {
			r.cancel()
		}
		return nil
	case model.Cancelled:
		return nil
	default:
		return ErrConflict
	}
}

func (s *Tasks) Retry(id, password string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	r := s.items[id]
	if r == nil {
		return ErrNotFound
	}
	if r.cancel != nil || !slices.Contains([]string{model.Failed, model.Cancelled, model.Interrupted}, r.task.Status) {
		return ErrConflict
	}
	if s.ctx.Err() != nil || len(s.queue) >= cap(s.queue) {
		return ErrBusy
	}
	req := r.task.Request
	req.Password = password
	if _, err := s.registry.Validate(req); err != nil {
		return err
	}
	if err := s.transition(r, model.Queued, "waiting", ""); err != nil {
		return err
	}
	r.password = password
	s.enqueue(r)
	return nil
}

func (s *Tasks) enqueue(r *taskRecord) {
	r.attempt++
	s.queue <- queuedJob{id: r.task.ID, attempt: r.attempt}
}

func (s *Tasks) Result(id string) (model.Task, *os.File, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	r := s.items[id]
	if r == nil || r.task.Status != model.Succeeded {
		return model.Task{}, nil, ErrNotFound
	}
	f, err := s.root.Open(resultPath(id))
	return r.task, f, err
}

func (s *Tasks) worker() {
	for {
		select {
		case <-s.ctx.Done():
			return
		case job := <-s.queue:
			if s.ctx.Err() == nil {
				s.execute(job)
			}
		}
	}
}

func (s *Tasks) execute(job queuedJob) {
	id := job.id
	s.mu.Lock()
	r := s.items[id]
	if r == nil || r.task.Status != model.Queued || r.attempt != job.attempt {
		s.mu.Unlock()
		return
	}
	if err := s.transition(r, model.Running, "preparing", ""); err != nil {
		s.mu.Unlock()
		return
	}
	ctx, cancel := context.WithTimeout(s.ctx, s.timeout)
	r.cancel = cancel
	task := r.task
	task.Request.Password = r.password
	r.password = ""
	s.mu.Unlock()
	defer cancel()

	stage := func(name string) {
		s.mu.Lock()
		defer s.mu.Unlock()
		if r.task.Stage == name {
			return
		}
		task := r.task
		task.Stage, task.Updated = name, time.Now().UTC()
		_ = s.put(r, task)
	}
	name, bytes, err := s.convert(ctx, task, stage)
	s.mu.Lock()
	defer s.mu.Unlock()
	r.cancel = nil
	switch {
	case s.ctx.Err() != nil:
		err = s.transition(r, model.Interrupted, "finished", "interrupted")
	case errors.Is(ctx.Err(), context.Canceled):
		err = s.transition(r, model.Cancelled, "finished", "")
	case errors.Is(ctx.Err(), context.DeadlineExceeded):
		err = s.transition(r, model.Failed, "finished", "timeout")
	case err != nil:
		err = s.transition(r, model.Failed, "finished", taskError(err))
	default:
		task := r.task
		task.Name, task.Size, task.Status, task.Stage, task.Updated = name, bytes, model.Succeeded, "finished", time.Now().UTC()
		exp := task.Updated.Add(s.lifetime)
		task.Expires = &exp
		err = s.put(r, task)
	}
	if err != nil || r.task.Status != model.Succeeded {
		_ = s.root.Remove(resultPath(id))
	}
}

func (s *Tasks) convert(ctx context.Context, task model.Task, stage func(string)) (string, int64, error) {
	c, err := s.registry.Validate(task.Request)
	if err != nil {
		return "", 0, err
	}
	o := c.Operation()
	workRel := "temp/job-" + storage.ID()
	if err := s.root.Mkdir(workRel, 0700); err != nil {
		return "", 0, err
	}
	defer s.root.RemoveAll(workRel)
	files := make([]string, 0, len(task.Inputs))
	for i, input := range task.Inputs {
		files = append(files, filepath.Join(s.root.Dir, inputPath(task.ID, i, input.Format)))
	}
	work := filepath.Join(s.root.Dir, workRel)
	output := filepath.Join(work, "result."+o.Output)
	outExt := o.Output
	batch := o.Batch && len(files) > 1
	fileForRun := func(source, dir string) (string, error) {
		if o.Engine == "pdfcpu" || o.Engine == "goldmark" || o.Engine == "excelize" {
			return source, nil
		}
		target := filepath.Join(dir, filepath.Base(source))
		if err := copyJobFile(ctx, source, target); err != nil {
			return "", err
		}
		return target, nil
	}
	validate := func(file, ext string) error {
		password := ""
		if o.ID == "pdf-encrypt" {
			password = task.Request.Password
		}
		return validateOutput(ctx, file, ext, password)
	}
	stage("converting")
	if batch {
		outExt = "zip"
		entries := make([]engine.ArchiveEntry, 0, len(files))
		for i, file := range files {
			unit := filepath.Join(work, fmt.Sprintf("file-%02d", i+1))
			if err := os.Mkdir(unit, 0700); err != nil {
				return "", 0, err
			}
			member := filepath.Join(unit, "output."+o.Output)
			file, err = fileForRun(file, unit)
			if err != nil {
				return "", 0, err
			}
			if err := c.Convert(ctx, engine.Run{Work: unit, Files: []string{file}, Output: member, Request: task.Request, Stage: stage}); err != nil {
				return "", 0, err
			}
			if err := validate(member, o.Output); err != nil {
				return "", 0, err
			}
			base := strings.TrimSuffix(task.Inputs[i].Name, filepath.Ext(task.Inputs[i].Name))
			entries = append(entries, engine.ArchiveEntry{Name: fmt.Sprintf("%02d-%s.%s", i+1, base, o.Output), Path: member})
		}
		stage("packaging")
		output = filepath.Join(work, "batch.zip")
		if err := engine.Archive(ctx, output, entries); err != nil {
			return "", 0, err
		}
	} else {
		for i, file := range files {
			files[i], err = fileForRun(file, work)
			if err != nil {
				return "", 0, err
			}
		}
		if err := c.Convert(ctx, engine.Run{Work: work, Files: files, Output: output, Request: task.Request, Stage: stage}); err != nil {
			return "", 0, err
		}
	}
	stage("validating")
	if err := validate(output, outExt); err != nil {
		return "", 0, err
	}
	info, err := os.Stat(output)
	if err != nil {
		return "", 0, err
	}
	name := task.Request.Filename
	if name == "" {
		name = strings.TrimSuffix(task.Inputs[0].Name, filepath.Ext(task.Inputs[0].Name)) + "-" + task.Operation
	}
	if !strings.HasSuffix(strings.ToLower(name), "."+outExt) {
		name += "." + outExt
	}
	if err := ctx.Err(); err != nil {
		return "", 0, err
	}
	outRel, err := filepath.Rel(s.root.Dir, output)
	if err != nil {
		return "", 0, err
	}
	if err = s.root.Rename(outRel, resultPath(task.ID)); err != nil {
		return "", 0, err
	}
	return name, info.Size(), nil
}

func copyJobFile(ctx context.Context, src, dst string) error {
	source, err := os.Open(src)
	if err != nil {
		return err
	}
	defer source.Close()
	target, err := os.OpenFile(dst, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	_, err = io.Copy(target, contextReader{ctx, source})
	return errors.Join(err, target.Close())
}

func validateOutput(ctx context.Context, path, ext, password string) error {
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() || info.Size() > engine.MaxOutput {
		return engine.ErrOutputLimit
	}
	switch ext {
	case "zip":
		z, err := zip.NewReader(f, info.Size())
		if err != nil || len(z.File) == 0 || len(z.File) > 500 {
			return engine.ErrProcessing
		}
		for _, item := range z.File {
			if !format.Name(item.Name) {
				return engine.ErrProcessing
			}
		}
		return nil
	case "pdf":
		return engine.ValidatePDF(ctx, path, password)
	default:
		return format.Validate(f, ext, info.Size())
	}
}

func taskError(err error) string {
	switch {
	case errors.Is(err, engine.ErrNoText):
		return "noText"
	case errors.Is(err, engine.ErrOutputLimit):
		return "limit"
	case errors.Is(err, engine.ErrUnavailable):
		return "unavailable"
	case errors.Is(err, engine.ErrOptions):
		return "invalid"
	default:
		return "processing"
	}
}

func (s *Tasks) maintain() {
	t := time.NewTicker(time.Minute)
	defer t.Stop()
	for {
		select {
		case <-s.ctx.Done():
			return
		case now := <-t.C:
			s.mu.Lock()
			for id, r := range s.items {
				if r.task.Expires == nil || r.task.Expires.After(now) {
					continue
				}
				if err := s.root.Remove(resultPath(id)); err != nil && !errors.Is(err, fs.ErrNotExist) {
					continue
				}
				if err := s.root.RemoveAll(jobDir(id)); err == nil {
					close(r.changed)
					delete(s.items, id)
				}
			}
			s.mu.Unlock()
		}
	}
}
