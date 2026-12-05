import { ArrowDownToLine, ArrowLeft, ArrowRight, ChevronRight, Copy, FilePlus2, FolderPlus, HardDriveUpload, PencilLine, Search, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert, CloseableDialog, FileIcon, Loading } from '../components/common'
import { useWorkspace } from '../contexts/workspace'
import { bytes, copyDocument, createDocument, deleteDocument, documentURL, documents, errorCode, updateDocumentLocation } from '../services/api'
import type { Document, Page } from '../services/api'
import {hasDroppedFiles} from '../features/workbench/droppedFiles'

type Action = 'create' | 'folder' | 'move' | 'copy' | 'delete'
const pageSize = 30

export default function Documents({onChanged,canDelete,onDelete}: {onChanged:(doc:Document,previous?:Document)=>void;canDelete:(id:string)=>boolean;onDelete:(id:string)=>void}) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { caps, revision, addFiles, addDropped, changed, notice } = useWorkspace()
  const folder = params.get('folder') ?? ''
  const [data, setData] = useState<Page<Document>>()
  const [offset, setOffset] = useState(0)
  const [search, setSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [format, setFormat] = useState('')
  const [sort, setSort] = useState('name')
  const [error, setError] = useState<string>()
  const [action, setAction] = useState<{kind: Action; doc?: Document}>()
  const [formError, setFormError] = useState<string>()
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [createFormat, setCreateFormat] = useState('md')
  const [pending, setPending] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const input = useRef<HTMLInputElement>(null)
  const directory = useRef<HTMLInputElement>(null)

  function open(kind: Action, doc?: Document) {
    setAction({kind, doc})
    setName(kind === 'copy' && doc ? doc.name.replace(/(\.[^.]+)$/, ' (2)$1') : doc?.name ?? '')
    setTarget(doc?.folder ?? folder)
    setFormError(undefined)
  }

  useEffect(() => {
    if (!params.has('create')) return
    setAction({kind:'create'})
    setName('')
    setTarget(folder)
    setFormError(undefined)
    const next = new URLSearchParams(params)
    next.delete('create')
    setParams(next, {replace:true})
  }, [params, folder, setParams])

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearchQuery(search.trim()); setOffset(0) }, 200)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const control = new AbortController()
    void documents({folder, q: searchQuery, format, sort, offset, limit: pageSize}, control.signal).then(result => {
      if (!control.signal.aborted) {
        setData(result)
        setError(undefined)
        if (!result.items.length && offset > 0) setOffset(Math.max(0, offset - pageSize))
      }
    }).catch((cause: unknown) => { if (!control.signal.aborted) setError(errorCode(cause)) })
    return () => control.abort()
  }, [folder, searchQuery, format, sort, offset, revision])

  function moveTo(next: string) {
    setData(undefined)
    setOffset(0)
    setSelected([])
    setSearch('')
    setParams(next ? {folder: next} : {})
  }

  function queue(files: File[]) {
    if (files.length) {
      addFiles(files, folder)
      notice('toast.queued')
    }
  }

  function drop(event: DragEvent) {
    if (!hasDroppedFiles(event.dataTransfer)) return
    event.preventDefault()
    event.stopPropagation()
    addDropped(event.dataTransfer,folder)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!action) return
    setPending(true)
    setFormError(undefined)
    const doc = action.doc
    try {
      switch (action.kind) {
        case 'create': {
          const fileName = name.trim().toLowerCase().endsWith('.' + createFormat) ? name.trim() : name.trim() + '.' + createFormat
          const made = await createDocument(fileName,folder,'file')
          void navigate('/editor/' + made.id)
          break
        }
        case 'folder':
          await createDocument(name.trim(),folder,'folder')
          break
        case 'move':
          if (doc) onChanged(await updateDocumentLocation(doc.id,name.trim(),target.trim()),doc)
          break
        case 'copy':
          if (doc) await copyDocument(doc.id,name.trim(),target.trim())
          break
        case 'delete': {
          const ids = doc ? [doc.id] : selected
          if (ids.some(id=>!canDelete(id))) {setFormError('unsaved');return}
          const failed: string[] = []
          for (const id of ids) {
            try { await deleteDocument(id);onDelete(id) }
            catch (cause) { failed.push(id); setFormError(errorCode(cause)) }
          }
          setSelected(all => all.filter(id => !ids.includes(id) || failed.includes(id)))
          if (failed.length) { changed(); return }
        }
      }
      setAction(undefined)
      changed()
      notice('toast.saved')
    } catch (cause) { setFormError(errorCode(cause)) } finally { setPending(false) }
  }

  const items = data?.items ?? []
  const segments = folder.split('/').filter(Boolean)
  return <>
    <div className="page-heading">
      <div><h1>{t('nav.documents')}</h1><p className="muted">{t('documents.description')}</p></div>
      <div className="button-row">
        <button onClick={() => open('folder')}><FolderPlus size={17} />{t('documents.newFolder')}</button>
        <button className="primary" onClick={() => open('create')}><FilePlus2 size={17} />{t('documents.create')}</button>
      </div>
    </div>
    <section data-drop-folder={folder} className={'dropzone' + (params.has('upload') ? ' dropzone-raised' : '')} onDrop={drop}>
      <span className="tool-icon green"><HardDriveUpload size={22} /></span>
      <div><strong>{t('upload.drop')}</strong><p className="muted">{caps && t('upload.limit', {size:bytes(caps.uploadBytes)})}</p></div>
      <div className="button-row">
        <button onClick={() => directory.current?.click()}>{t('upload.folders')}</button>
        <button onClick={() => input.current?.click()}><Upload size={16} />{t('upload.browse')}</button>
      </div>
      <input ref={input} type="file" multiple hidden aria-label={t('upload.browse')} onChange={event => {queue(Array.from(event.target.files ?? [])); event.target.value = ''}} />
      <input ref={element => {directory.current = element; element?.setAttribute('webkitdirectory','')}} type="file" multiple hidden aria-label={t('upload.folders')} onChange={event => {queue(Array.from(event.target.files ?? [])); event.target.value = ''}} />
    </section>
    <section className="panel files-panel">
      <nav className="folder-crumb" aria-label={t('documents.location')}>
        <button className="plain" onClick={() => moveTo('')}>{t('documents.all')}</button>
        {segments.map((part, index) => <span key={segments.slice(0,index+1).join('/')}><ChevronRight size={15} /><button className="plain" onClick={() => moveTo(segments.slice(0,index+1).join('/'))}>{part}</button></span>)}
      </nav>
      <div className="filters">
        <label className="search-input"><Search size={17} /><input aria-label={t('documents.search')} placeholder={t('documents.search')} value={search} onChange={event => setSearch(event.target.value)} /></label>
        <select aria-label={t('documents.format')} value={format} onChange={event => {setFormat(event.target.value);setOffset(0)}}>
          <option value="">{t('documents.allFormats')}</option>
          {caps?.formats.map(ft => <option key={ft.extension} value={ft.extension}>{ft.extension.toUpperCase()}</option>)}
        </select>
        <select aria-label={t('documents.sort')} value={sort} onChange={event => {setSort(event.target.value);setOffset(0)}}>
          <option value="name">{t('documents.byName')}</option><option value="updated">{t('documents.byDate')}</option><option value="size">{t('documents.bySize')}</option>
        </select>
      </div>
      <Alert code={error} />
      {selected.length > 0 && <div className="selection"><span>{t('documents.selected', {count:selected.length})}</span><button className="danger" onClick={() => open('delete')}><Trash2 size={16} />{t('delete')}</button><button onClick={() => setSelected([])}>{t('clear')}</button></div>}
      {!data && !error ? <Loading /> : <div className="file-table">
        {items.length ? <>
          <div className="file-row file-head">
            <input type="checkbox" aria-label={t('documents.selectPage')} checked={items.every(doc => selected.includes(doc.id))} onChange={event => setSelected(all => event.target.checked ? [...new Set([...all, ...items.map(doc => doc.id)])] : all.filter(id => !items.some(doc => doc.id === id)))} />
            <span>{t('documents.name')}</span><span>{t('documents.updated')}</span><span>{t('documents.size')}</span><span>{t('documents.actions')}</span>
          </div>
          {items.map(doc => <div className="file-row" key={doc.id}>
            <input type="checkbox" aria-label={t('documents.select', {name:doc.name})} checked={selected.includes(doc.id)} onChange={event => setSelected(all => event.target.checked ? [...all,doc.id] : all.filter(id => id !== doc.id))} />
            <div className="file-name">
              <span className="file-icon"><FileIcon format={doc.format} size={19} /></span>
              {doc.format ? <Link to={'/editor/' + doc.id}>{doc.name}</Link> : <button className="plain" onClick={() => moveTo([doc.folder,doc.name].filter(Boolean).join('/'))}>{doc.name}</button>}
            </div>
            <time>{new Date(doc.updated).toLocaleDateString(i18n.language)}</time>
            <span className="file-size">{doc.format ? bytes(doc.version.size) : ''}</span>
            <div className="file-actions">
              {doc.format && <a className="icon-button" href={documentURL(doc.id)} title={t('download')} aria-label={t('download')}><ArrowDownToLine size={16} /></a>}
              <button className="icon-button" title={t('documents.move')} aria-label={t('documents.move')} onClick={() => open('move',doc)}><PencilLine size={16} /></button>
              {doc.format && <button className="icon-button" title={t('documents.copy')} aria-label={t('documents.copy')} onClick={() => open('copy',doc)}><Copy size={16} /></button>}
              <button className="icon-button" title={t('delete')} aria-label={t('delete')} onClick={() => open('delete',doc)}><Trash2 size={16} /></button>
            </div>
          </div>)}
        </> : <div className="empty"><span className="tool-icon neutral"><FileIcon /></span><div><strong>{t('documents.empty')}</strong><p>{t('documents.emptyDescription')}</p></div></div>}
      </div>}
      {data && data.total > pageSize && <div className="pagination"><span>{t('documents.range',{start:offset+1,end:offset+items.length,total:data.total})}</span><button className="icon-button" aria-label={t('previous')} disabled={offset===0} onClick={() => setOffset(offset-pageSize)}><ArrowLeft size={17} /></button><button className="icon-button" aria-label={t('next')} disabled={offset+pageSize>=data.total} onClick={() => setOffset(offset+pageSize)}><ArrowRight size={17} /></button></div>}
    </section>
    {action && <CloseableDialog title={t('documents.dialog.' + action.kind)} close={() => {if (!pending) setAction(undefined)}}>
      <form className="field-stack" onSubmit={submit}>
        {action.kind === 'delete' ? <p>{t('documents.confirmDelete', {count:action.doc ? 1 : selected.length})}</p> : <label>{t('documents.name')}<input value={name} maxLength={180} required onChange={event => setName(event.target.value)} /></label>}
        {action.kind === 'create' && <label>{t('documents.format')}<select value={createFormat} onChange={event => setCreateFormat(event.target.value)}>
          {caps?.formats.filter(ft => ft.create).map(ft => <option key={ft.extension} value={ft.extension}>{ft.extension.toUpperCase()}</option>)}
        </select></label>}
        {(action.kind === 'move' || action.kind === 'copy') && <label>{t('documents.target')}<input value={target} onChange={event => setTarget(event.target.value)} placeholder={t('documents.rootFolder')} /></label>}
        <Alert code={formError} />
        <div className="dialog-buttons"><button type="button" onClick={() => setAction(undefined)} disabled={pending}>{t('cancel')}</button><button className={action.kind === 'delete' ? 'danger' : 'primary'} disabled={pending}>{t(action.kind === 'delete' ? 'delete' : 'save')}</button></div>
      </form>
    </CloseableDialog>}
  </>
}
