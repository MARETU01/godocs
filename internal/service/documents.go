package service

import (
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"maps"
	"os"
	"path"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/MARETU01/godocs/internal/format"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/storage"
)

var (
	ErrNotFound    = errors.New("resource not found")
	ErrConflict    = errors.New("resource changed or name already exists")
	ErrLimit       = errors.New("resource limit exceeded")
	ErrInvalid     = errors.New("invalid request")
	ErrBusy        = errors.New("resource is busy")
	ErrUnavailable = errors.New("engine unavailable")
)

const MaxTextBytes = 4 << 20
const maxDocuments = 10000

type Documents struct {
	root      *storage.Root
	mu        sync.RWMutex
	catalog   map[string]model.Document
	maxBytes  int64
	keep      int
	admission chan struct{}
}

func OpenDocuments(root *storage.Root, maxBytes int64, keep int) (*Documents, error) {
	d := &Documents{root: root, catalog: make(map[string]model.Document), maxBytes: maxBytes, keep: keep, admission: make(chan struct{}, 4)}
	err := storage.ReadJSON(root.Root, "documents/catalog.json", &d.catalog)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, err
	}
	if d.catalog == nil {
		return nil, errors.New("invalid document catalog")
	}
	keepBlobs := map[string]bool{}
	for id, doc := range d.catalog {
		if !storage.ValidID(id) || id != doc.ID || !format.Name(doc.Name) || !format.ValidFolder(doc.Folder) {
			return nil, errors.New("invalid document catalog entry")
		}
		if doc.Format == "" {
			continue
		}
		if len(doc.Versions) == 0 || doc.Versions[0] != doc.Version {
			return nil, errors.New("invalid version history")
		}
		for _, v := range doc.Versions {
			if !storage.ValidID(v.ID) || len(v.SHA256) != 64 {
				return nil, errors.New("invalid document version")
			}
			info, err := root.Lstat(blob(v.ID))
			if err != nil || !info.Mode().IsRegular() || info.Size() != v.Size {
				return nil, errors.New("missing or damaged document version")
			}
			keepBlobs[v.ID] = true
		}
	}
	items, err := fs.ReadDir(root.FS(), "versions")
	if err != nil {
		return nil, err
	}
	for _, item := range items {
		name := item.Name()
		if !keepBlobs[name] && (storage.ValidID(name) || strings.HasPrefix(name, ".incoming-")) {
			if err := root.Remove(blob(name)); err != nil {
				return nil, err
			}
		}
	}
	return d, nil
}

func blob(id string) string { return "versions/" + id }

func public(doc model.Document) model.Document { doc.Versions = nil; return doc }
func (d *Documents) Get(id string) (model.Document, error) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	doc, ok := d.catalog[id]
	if !ok {
		return doc, ErrNotFound
	}
	doc.Versions = slices.Clone(doc.Versions)
	return doc, nil
}

type Query struct {
	Folder, Search, Format, Sort string
	Recent                       bool
	Recursive                    bool
	Offset, Limit                int
}

func (d *Documents) List(q Query) ([]model.Document, int) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	result := make([]model.Document, 0)
	for _, doc := range d.catalog {
		switch {
		case q.Recent:
			if doc.Opened == nil {
				continue
			}
		case q.Search != "" || q.Recursive:
			if q.Folder != "" && doc.Folder != q.Folder && !strings.HasPrefix(doc.Folder, q.Folder+"/") {
				continue
			}
			if !strings.Contains(strings.ToLower(doc.Name), strings.ToLower(q.Search)) {
				continue
			}
		default:
			if doc.Folder != q.Folder {
				continue
			}
		}
		if q.Format != "" && doc.Format != q.Format {
			continue
		}
		result = append(result, public(doc))
	}
	slices.SortFunc(result, func(a, b model.Document) int {
		if q.Recent {
			if order := b.Opened.Compare(*a.Opened); order != 0 {
				return order
			}
		}
		if a.Format == "" && b.Format != "" {
			return -1
		}
		if a.Format != "" && b.Format == "" {
			return 1
		}
		switch q.Sort {
		case "updated":
			if order := b.Updated.Compare(a.Updated); order != 0 {
				return order
			}
		case "size":
			if order := cmp.Compare(b.Version.Size, a.Version.Size); order != 0 {
				return order
			}
		}
		return cmp.Or(cmp.Compare(strings.ToLower(a.Name), strings.ToLower(b.Name)), cmp.Compare(a.ID, b.ID))
	})
	total := len(result)
	start := min(q.Offset, total)
	return result[start:min(start+q.Limit, total)], total
}

func (d *Documents) publish(next map[string]model.Document) error {
	if err := storage.AtomicJSON(d.root.Root, "documents/catalog.json", next); err != nil {
		return err
	}
	d.catalog = next
	return nil
}

func pathConflict(catalog map[string]model.Document, id, folder, name string) bool {
	for _, doc := range catalog {
		if doc.ID != id && strings.EqualFold(doc.Folder, folder) && strings.EqualFold(doc.Name, name) {
			return true
		}
	}
	return false
}
func folderExists(catalog map[string]model.Document, folder string) bool {
	if folder == "" {
		return true
	}
	for _, doc := range catalog {
		if doc.Format == "" && path.Join(doc.Folder, doc.Name) == folder {
			return true
		}
	}
	return false
}

func (d *Documents) stage(ctx context.Context, r io.Reader, ext string, limit int64, validateCSV bool) (model.Version, error) {
	select {
	case d.admission <- struct{}{}:
		defer func() { <-d.admission }()
	default:
		return model.Version{}, ErrBusy
	}
	id := storage.ID()
	tmp := blob(".incoming-" + id)
	f, err := d.root.OpenFile(tmp, os.O_RDWR|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return model.Version{}, err
	}
	defer d.root.Remove(tmp)
	h := sha256.New()
	n, err := io.Copy(io.MultiWriter(f, h), io.LimitReader(contextReader{ctx, r}, limit+1))
	if err == nil && n > limit {
		err = ErrLimit
	}
	if err == nil {
		err = format.Validate(f, ext, n)
	}
	if err == nil && validateCSV {
		err = format.ValidateCSV(contextReader{ctx, io.NewSectionReader(f, 0, n)})
	}
	if err == nil {
		err = f.Sync()
	}
	err = errors.Join(err, f.Close())
	if err != nil {
		return model.Version{}, err
	}
	if err = ctx.Err(); err != nil {
		return model.Version{}, err
	}
	if err = d.root.Rename(tmp, blob(id)); err != nil {
		return model.Version{}, err
	}
	return model.Version{ID: id, Size: n, SHA256: hex.EncodeToString(h.Sum(nil)), Created: time.Now().UTC()}, nil
}

type contextReader struct {
	ctx context.Context
	r   io.Reader
}

func (r contextReader) Read(p []byte) (int, error) {
	if err := r.ctx.Err(); err != nil {
		return 0, err
	}
	return r.r.Read(p)
}

func (d *Documents) Create(ctx context.Context, name, folder string, r io.Reader) (model.Document, error) {
	if !format.Name(name) || !format.ValidFolder(folder) {
		return model.Document{}, ErrInvalid
	}
	doc := model.Document{ID: storage.ID(), Name: name, Folder: folder, Created: time.Now().UTC()}
	doc.Updated = doc.Created
	if r != nil {
		doc.Format = format.Extension(name)
		if _, ok := format.Lookup(doc.Format); !ok {
			return model.Document{}, format.ErrInvalid
		}
		v, err := d.stage(ctx, r, doc.Format, d.maxBytes, false)
		if err != nil {
			return model.Document{}, err
		}
		v.Source = "create"
		doc.Version = v
		doc.Versions = []model.Version{v}
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	var err error
	switch {
	case len(d.catalog) >= maxDocuments:
		err = ErrLimit
	case !folderExists(d.catalog, folder):
		err = ErrNotFound
	case pathConflict(d.catalog, "", folder, name):
		err = ErrConflict
	default:
		next := maps.Clone(d.catalog)
		next[doc.ID] = doc
		err = d.publish(next)
	}
	if err != nil && doc.Version.ID != "" {
		_ = d.root.Remove(blob(doc.Version.ID))
	}
	return public(doc), err
}

func (d *Documents) EnsureFolder(ctx context.Context, folder string) error {
	if !format.ValidFolder(folder) {
		return ErrInvalid
	}
	if folder == "" {
		return nil
	}
	var parent string
	for _, name := range strings.Split(folder, "/") {
		if err := ctx.Err(); err != nil {
			return err
		}
		full := path.Join(parent, name)
		d.mu.RLock()
		exists := folderExists(d.catalog, full)
		d.mu.RUnlock()
		if !exists {
			if _, err := d.Create(ctx, name, parent, nil); err != nil {
				if !errors.Is(err, ErrConflict) {
					return err
				}
				d.mu.RLock()
				exists = folderExists(d.catalog, full)
				d.mu.RUnlock()
				if !exists {
					return err
				}
			}
		}
		parent = full
	}
	return nil
}

func (d *Documents) Save(ctx context.Context, id, base, source string, r io.Reader, textOnly bool) (model.Document, error) {
	doc, err := d.Get(id)
	if err != nil {
		return doc, err
	}
	limit := d.maxBytes
	entry, known := format.Lookup(doc.Format)
	if textOnly {
		if entry.Edit != "text" {
			return doc, ErrInvalid
		}
		limit = min(limit, MaxTextBytes)
	}
	if !known {
		return doc, ErrInvalid
	}
	v, err := d.stage(ctx, r, doc.Format, limit, textOnly && doc.Format == "csv")
	if err != nil {
		return doc, err
	}
	v.Source = source
	return d.save(id, base, v)
}

func (d *Documents) save(id, base string, v model.Version) (model.Document, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	used := false
	defer func() {
		if !used {
			_ = d.root.Remove(blob(v.ID))
		}
	}()
	doc, ok := d.catalog[id]
	if !ok {
		return doc, ErrNotFound
	}
	if doc.Version.SHA256 == v.SHA256 {
		return public(doc), nil
	}
	if doc.Version.ID != base {
		return doc, ErrConflict
	}
	doc.Updated = v.Created
	doc.Version = v
	history := append([]model.Version{v}, doc.Versions...)
	doc.Versions = history[:min(len(history), d.keep)]
	next := maps.Clone(d.catalog)
	next[id] = doc
	if err := d.publish(next); err != nil {
		return doc, err
	}
	used = true
	for _, old := range history[len(doc.Versions):] {
		_ = d.root.Remove(blob(old.ID))
	}
	return public(doc), nil
}

func (d *Documents) Open(id, version string) (model.Document, model.Version, *os.File, error) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	doc, ok := d.catalog[id]
	if !ok || doc.Format == "" {
		return doc, model.Version{}, nil, ErrNotFound
	}
	if version == "" {
		version = doc.Version.ID
	}
	for _, v := range doc.Versions {
		if version == v.ID {
			f, err := d.root.Open(blob(v.ID))
			if err == nil {
				info, check := f.Stat()
				if check != nil || !info.Mode().IsRegular() || info.Size() != v.Size {
					f.Close()
					return doc, v, nil, errors.New("invalid version file")
				}
			}
			return public(doc), v, f, err
		}
	}
	return doc, model.Version{}, nil, ErrNotFound
}

func (d *Documents) Restore(ctx context.Context, id, version, base string) (model.Document, error) {
	doc, _, f, err := d.Open(id, version)
	if err != nil {
		return doc, err
	}
	defer f.Close()
	return d.Save(ctx, id, base, "restore", f, false)
}

func (d *Documents) MarkOpened(id string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	doc, ok := d.catalog[id]
	if !ok || doc.Format == "" {
		return ErrNotFound
	}
	now := time.Now().UTC()
	doc.Opened = &now
	next := maps.Clone(d.catalog)
	next[id] = doc
	return d.publish(next)
}

func (d *Documents) Move(id, name, folder string) (model.Document, error) {
	if !format.Name(name) || !format.ValidFolder(folder) {
		return model.Document{}, ErrInvalid
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	doc, ok := d.catalog[id]
	if !ok || !folderExists(d.catalog, folder) {
		return doc, ErrNotFound
	}
	if doc.Format != "" && format.Extension(name) != doc.Format {
		return doc, ErrInvalid
	}
	if pathConflict(d.catalog, id, folder, name) {
		return doc, ErrConflict
	}
	next := maps.Clone(d.catalog)
	if doc.Format == "" {
		oldPath, newPath := path.Join(doc.Folder, doc.Name), path.Join(folder, name)
		if folder == oldPath || strings.HasPrefix(folder, oldPath+"/") {
			return doc, ErrInvalid
		}
		for key, child := range next {
			if child.Folder == oldPath || strings.HasPrefix(child.Folder, oldPath+"/") {
				child.Folder = newPath + strings.TrimPrefix(child.Folder, oldPath)
				if !format.ValidFolder(child.Folder) {
					return doc, ErrInvalid
				}
				next[key] = child
			}
		}
	}
	doc.Name, doc.Folder, doc.Updated = name, folder, time.Now().UTC()
	next[id] = doc
	return public(doc), d.publish(next)
}

func (d *Documents) Copy(ctx context.Context, id, name, folder string) (model.Document, error) {
	d.mu.RLock()
	source, ok := d.catalog[id]
	d.mu.RUnlock()
	if ok && source.Format == "" {
		return d.copyFolder(ctx, id, name, folder)
	}
	doc, _, f, err := d.Open(id, "")
	if err != nil {
		return doc, err
	}
	defer f.Close()
	if format.Extension(name) != doc.Format {
		return doc, ErrInvalid
	}
	return d.Create(ctx, name, folder, f)
}

func (d *Documents) copyFolder(ctx context.Context, id, name, folder string) (model.Document, error) {
	if !format.Name(name) || !format.ValidFolder(folder) {
		return model.Document{}, ErrInvalid
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	source, ok := d.catalog[id]
	if !ok || !folderExists(d.catalog, folder) {
		return model.Document{}, ErrNotFound
	}
	from, to := path.Join(source.Folder, source.Name), path.Join(folder, name)
	if inFolder(folder, from) || !format.ValidFolder(to) {
		return model.Document{}, ErrInvalid
	}
	if pathConflict(d.catalog, "", folder, name) {
		return model.Document{}, ErrConflict
	}
	now := time.Now().UTC()
	copy := model.Document{ID: storage.ID(), Name: name, Folder: folder, Created: now, Updated: now}
	next := maps.Clone(d.catalog)
	next[copy.ID] = copy
	linked := []string{}
	committed := false
	defer func() {
		if !committed {
			for _, version := range linked {
				_ = d.root.Remove(blob(version))
			}
		}
	}()
	for _, child := range d.catalog {
		if !inFolder(child.Folder, from) {
			continue
		}
		if err := ctx.Err(); err != nil {
			return model.Document{}, err
		}
		if len(next) >= maxDocuments {
			return model.Document{}, ErrLimit
		}
		child.Folder = to + strings.TrimPrefix(child.Folder, from)
		if !format.ValidFolder(child.Folder) {
			return model.Document{}, ErrInvalid
		}
		child.ID, child.Created, child.Updated, child.Opened = storage.ID(), now, now, nil
		if child.Format != "" {
			version := child.Version
			version.ID, version.Created, version.Source = storage.ID(), now, "create"
			// Each copy gets an independent revision name for the immutable bytes.
			if err := d.root.Link(blob(child.Version.ID), blob(version.ID)); err != nil {
				return model.Document{}, err
			}
			linked = append(linked, version.ID)
			child.Version, child.Versions = version, []model.Version{version}
		}
		next[child.ID] = child
	}
	if len(next) > maxDocuments {
		return model.Document{}, ErrLimit
	}
	if err := ctx.Err(); err != nil {
		return model.Document{}, err
	}
	if err := d.publish(next); err != nil {
		return model.Document{}, err
	}
	committed = true
	return copy, nil
}

func inFolder(folder, parent string) bool {
	return folder == parent || strings.HasPrefix(folder, parent+"/")
}

func (d *Documents) Delete(id string) error {
	return d.delete(id, false)
}

func (d *Documents) DeleteTree(id string) error {
	return d.delete(id, true)
}

func (d *Documents) delete(id string, recursive bool) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	doc, ok := d.catalog[id]
	if !ok {
		return ErrNotFound
	}
	removed := []model.Document{doc}
	if doc.Format == "" {
		folder := path.Join(doc.Folder, doc.Name)
		for _, child := range d.catalog {
			if inFolder(child.Folder, folder) {
				if !recursive {
					return ErrConflict
				}
				removed = append(removed, child)
			}
		}
	}
	next := maps.Clone(d.catalog)
	for _, item := range removed {
		delete(next, item.ID)
	}
	if err := d.publish(next); err != nil {
		return err
	}
	for _, item := range removed {
		for _, v := range item.Versions {
			_ = d.root.Remove(blob(v.ID))
		}
	}
	return nil
}

func (d *Documents) Pin(id, target string) (model.Input, error) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	doc, ok := d.catalog[id]
	if !ok || doc.Format == "" {
		return model.Input{}, ErrNotFound
	}
	if err := d.root.Link(blob(doc.Version.ID), target); err != nil {
		return model.Input{}, err
	}
	return model.Input{Document: id, Version: doc.Version.ID, Format: doc.Format, Name: doc.Name}, nil
}
