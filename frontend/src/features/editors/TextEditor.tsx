import { markdown as markdownLanguage } from '@codemirror/lang-markdown'
import CodeMirror from '@uiw/react-codemirror'
import { BookOpen, Columns2, Download, ListTree, Save, Table2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Loading } from '../../components/common'
import { useWorkspace } from '../../contexts/workspace'
import { errorCode, readDocumentText, saveDocumentText } from '../../services/api'
import type { Document } from '../../services/api'
import CsvTable from './CsvTable'
import { indexCsv } from './csv'

const MarkdownPreview = lazy(() => import('./MarkdownPreview'))
const markdownExtensions = [markdownLanguage()]

function readDraft(key: string): {version: string; text: string} | undefined {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return
    const value: unknown = JSON.parse(raw)
    if (typeof value === 'object' && value && 'version' in value && 'text' in value && typeof value.version === 'string' && typeof value.text === 'string') {
      return {version:value.version, text:value.text}
    }
  } catch { /* browser storage is optional */ }
}

export default function TextEditor({ document: doc, readOnly, markdown, update, onDirty, maxBytes }: {
  document: Document; readOnly: boolean; markdown: boolean; update: (doc: Document) => void; onDirty: (dirty: boolean) => void; maxBytes: number;
}) {
  const {t} = useTranslation()
  const {notice, changed} = useWorkspace()
  const csv = doc.format === 'csv'
  const key = 'godocs.draft.' + doc.id
  const [text,setText] = useState('')
  const [saved,setSaved] = useState<{version:string; text:string}>()
  const [draft,setDraft] = useState(() => readOnly ? undefined : readDraft(key))
  const [error,setError] = useState<string>()
  const [saving,setSaving] = useState(false)
  const [auto,setAuto] = useState(true)
  const [view,setView] = useState(csv ? 'table' : 'split')
  const [toc,setToc] = useState(false)
  const [dark,setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const [loadKey,setLoadKey] = useState(0)
  const writing = useRef(false)
  const dirty = Boolean(saved && text !== saved.text)
  const csvData = useMemo(()=>csv ? indexCsv(text) : undefined,[csv,text])
  const invalidCsv = csvData?.invalidRow
  const blocker = useEffectEvent(() => t('editor.leave'))

  useEffect(() => {
    const observer = new MutationObserver(() => setDark(document.documentElement.dataset.theme === 'dark'))
    observer.observe(document.documentElement,{attributes:true, attributeFilter:['data-theme']})
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setError(undefined)
    void readDocumentText(doc.id,controller.signal,csv).then(saved => {
      setSaved(saved)
      const data = saved.text
      setText(data)
      setDraft(previous => previous?.text === data ? undefined : previous)
    }).catch((cause:unknown) => { if (!controller.signal.aborted) setError(errorCode(cause)) })
    return () => controller.abort()
  }, [doc.id,csv,loadKey])

  useEffect(() => {
    onDirty(dirty || saving || Boolean(draft))
    return () => onDirty(false)
  }, [dirty,saving,draft,onDirty])

  useEffect(() => {
    if (readOnly || !saved || draft) return
    try {
      if (dirty) localStorage.setItem(key, JSON.stringify({version:saved.version,text}))
      else localStorage.removeItem(key)
    } catch { /* a large draft can exceed the browser quota */ }
  }, [dirty,draft,key,readOnly,saved,text])

  useEffect(() => {
    if (!dirty && !saving && !draft) return
    const before = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    const navigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
      const a = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (a instanceof HTMLAnchorElement && a.origin === location.origin && !a.pathname.startsWith('/api/') && !a.download && a.pathname !== location.pathname && !window.confirm(blocker())) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', before)
    document.addEventListener('click',navigation,true)
    return () => {window.removeEventListener('beforeunload',before);document.removeEventListener('click',navigation,true)}
  }, [dirty,draft,saving])

  const saveLatest = useEffectEvent(async (manual: boolean) => {
    if (writing.current || readOnly || !saved || !dirty || draft || invalidCsv) return
    if (new TextEncoder().encode(text).byteLength > maxBytes) {setError('limit');return}
    const current = text
    writing.current = true
    setSaving(true)
    setError(undefined)
    try {
      const data = await saveDocumentText(doc.id,saved.version,current)
      setSaved({version:data.version.id,text:current})
      update(data)
      changed()
      if (manual) notice('toast.saved')
    } catch (cause) {setError(errorCode(cause))} finally {setSaving(false);writing.current=false}
  })

  useEffect(() => {
    if (!auto || !dirty || saving || draft || error || invalidCsv) return
    const timer = window.setTimeout(() => {void saveLatest(false)},1400)
    return () => window.clearTimeout(timer)
  }, [text,auto,dirty,saving,draft,error,invalidCsv])

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (!event.isComposing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {event.preventDefault();void saveLatest(true)}
    }
    window.addEventListener('keydown',keydown)
    return () => window.removeEventListener('keydown',keydown)
  }, [])

  function downloadDraft(content: string) {
    const url = URL.createObjectURL(new Blob([content],{type:csv ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8'}))
    const a = document.createElement('a')
    a.href=url
    a.download=doc.name
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (!saved) return error ? <div className="field-stack"><Alert code={error}/><button onClick={() => setLoadKey(x=>x+1)}>{t('retry')}</button></div> : <Loading />
  return <section className="panel editor-panel">
    <div className="editor-toolbar">
      {csv && <div className="button-row">
        <button aria-pressed={view==='table'} onClick={()=>setView('table')}><Table2 size={16} />{t('csv.table')}</button>
        <button aria-pressed={view==='source'} onClick={()=>setView('source')}>{t('editor.source')}</button>
      </div>}
      {markdown && <div className="button-row">
        <button aria-pressed={view==='source'} onClick={() => setView('source')}>{t('editor.source')}</button>
        <button aria-pressed={view==='split'} onClick={() => setView('split')}><Columns2 size={16} />{t('editor.split')}</button>
        <button aria-pressed={view==='preview'} onClick={() => setView('preview')}><BookOpen size={16} />{t('editor.preview')}</button>
        {view!=='source' && <button className="icon-button" aria-label={t('editor.outline')} aria-pressed={toc} onClick={() => setToc(!toc)}><ListTree size={19} /></button>}
      </div>}
      {!readOnly && <div className="button-row">
        <label className="check-label"><input type="checkbox" checked={auto} onChange={event => setAuto(event.target.checked)} />{t('editor.autosave')}</label>
        <button className="primary" disabled={saving || !dirty || Boolean(draft) || Boolean(invalidCsv)} onClick={() => {void saveLatest(true)}}><Save size={17} />{t(saving ? 'editor.saving':'save')}</button>
      </div>}
    </div>
    {draft && <div className="notice draft-notice">
      <span>{t(draft.version === saved.version ? 'editor.draft' : 'editor.oldDraft')}</span>
      <div className="button-row">
        {draft.version===saved.version && <button onClick={() => {setText(draft.text);setDraft(undefined)}}>{t('editor.recover')}</button>}
        <button onClick={() => downloadDraft(draft.text)}>{t('editor.downloadDraft')}</button>
        <button onClick={() => {try {localStorage.removeItem(key)} catch { /* optional storage */ } setDraft(undefined)}}>{t('editor.discardDraft')}</button>
      </div>
    </div>}
    <Alert code={error} />
    {error === 'conflict' && <div className="notice draft-notice"><span>{t('editor.conflict')}</span><div className="button-row">
      <button onClick={() => downloadDraft(text)}><Download size={16} />{t('editor.downloadDraft')}</button>
      <button onClick={() => {setDraft({version:saved.version,text});setLoadKey(x=>x+1)}}>{t('editor.reload')}</button>
    </div></div>}
    {invalidCsv && <p className="notice error" role="status">{t('csv.invalidRow',{row:invalidCsv})}</p>}
    {view==='table' ? (csvData?.rows && <CsvTable source={text} rows={csvData.rows} columns={csvData.columns}
      readOnly={readOnly || Boolean(draft)} update={setText} />) :
      <div className={'editor-grid' + (markdown && view==='split' ? ' split':'')}>
        {(!markdown || view!=='preview') && <div className="code-area"><CodeMirror value={text} height="100%" theme={dark ? 'dark':'light'} readOnly={readOnly || Boolean(draft)} extensions={markdown ? markdownExtensions : []} onChange={setText} aria-label={t('editor.source')} /></div>}
        {markdown && view!=='source' && <Suspense fallback={<Loading />}><MarkdownPreview source={text} outline={toc} /></Suspense>}
      </div>}
    <div className="editor-footer">{!csv && <span>{t('editor.characters',{count:Array.from(text).length})} · {t('editor.words',{count:text.trim().split(/\s+/).filter(Boolean).length})}</span>}{!readOnly && <span>{t(dirty ? 'editor.unsaved' : 'editor.saved')}</span>}</div>
  </section>
}
