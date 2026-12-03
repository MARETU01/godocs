import { ArrowDownToLine, ArrowLeftRight, History, PencilLine } from 'lucide-react'
import { lazy, Suspense, useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Alert, CloseableDialog, FileIcon, Loading } from '../components/common'
import { useWorkspace } from '../contexts/workspace'
import { base, bytes, documentURL, errorCode, etag, http } from '../services/api'
import type { Document, Version } from '../services/api'

const TextEditor = lazy(() => import('../features/editors/TextEditor'))
const OfficeEditor = lazy(() => import('../features/editors/OfficeEditor'))
const OfficePreviewFallback = lazy(() => import('../features/editors/OfficePreviewFallback'))
const PDFViewer = lazy(() => import('../features/pdf/PDFViewer'))

export default function Editor() {
  const { id } = useParams()
  if (!id) return null
  return <WorkspaceEditor key={id} id={id} />
}

function WorkspaceEditor({id}: {id: string}) {
  const { t, i18n } = useTranslation()
  const {caps, capError, changed, notice} = useWorkspace()
  const [doc,setDoc] = useState<Document>()
  const [error,setError] = useState<string>()
  const [history,setHistory] = useState<Version[]>()
  const [historyError,setHistoryError] = useState<string>()
  const [restore,setRestore] = useState<Version>()
  const [versionEpoch,setVersionEpoch] = useState(0)
  const [office,setOffice] = useState(false)
  const [busy,setBusy] = useState(false)
  const [dirty,setDirty] = useState(false)
  const confirmLeave = useEffectEvent(() => window.confirm(t('editor.officeLeave')))

  useEffect(() => {
    const control = new AbortController()
    void http.get<Document>('/documents/' + id, {signal:control.signal}).then(({data}) => {
      setDoc(data)
      if (data.format) void http.post('/documents/' + id + '/opened', undefined, {signal:control.signal}).catch(() => undefined)
    }).catch((cause: unknown) => {if (!control.signal.aborted) setError(errorCode(cause))})
    return () => control.abort()
  }, [id])

  useEffect(() => {
    if (!office || !dirty) return
    const before = (event: BeforeUnloadEvent) => {event.preventDefault();event.returnValue = ''}
    const navigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (link instanceof HTMLAnchorElement && link.origin === location.origin && !link.pathname.startsWith('/api/') && link.pathname !== location.pathname && !confirmLeave()) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload',before)
    document.addEventListener('click',navigate,true)
    return () => {window.removeEventListener('beforeunload',before);document.removeEventListener('click',navigate,true)}
  },[office,dirty])

  function refreshSaved() {
    void http.get<Document>('/documents/'+id).then(({data})=> {setDoc(data);changed()}).catch(()=>undefined)
  }

  async function showHistory() {
    setHistory([])
    setHistoryError(undefined)
    try {
      setHistory((await http.get<Version[]>('/documents/' + id + '/versions')).data)
    } catch (cause) { setHistoryError(errorCode(cause)) }
  }

  async function restoreVersion() {
    if (!restore || !doc) return
    setBusy(true)
    setHistoryError(undefined)
    try {
      const {data} = await http.post<Document>('/documents/' + id + '/versions/' + restore.id + '/restore', undefined, {headers:etag(doc.version.id)})
      setDoc(data)
      setVersionEpoch(value => value + 1)
      setRestore(undefined)
      setHistory(undefined)
      changed()
      notice('toast.restored')
    } catch (cause) { setHistoryError(errorCode(cause)) } finally { setBusy(false) }
  }

  if (error || capError && !caps) return <Alert code={error ?? capError} />
  if (!doc || !caps) return <Loading />
  const ft = caps.formats.find(item => item.extension === doc.format)
  const canOffice = ft?.edit === 'office'
  const showOffice = canOffice && (office || ft.preview === 'office')
  const preview = ft?.preview
  return <>
    <div className="page-heading editor-heading">
      <div className="document-title"><span className="tool-icon green"><FileIcon format={doc.format} /></span><div><h1>{doc.name}</h1><p className="muted">{doc.format?.toUpperCase()} · {bytes(doc.version.size)}</p></div></div>
      <div className="button-row">
        {canOffice && <button onClick={() => {
          if (!office || !dirty || window.confirm(t('editor.officeLeave'))) {setOffice(!office);setDirty(false);if (office) refreshSaved()}
        }}><PencilLine size={17} />{t(office ? 'editor.preview' : preview === 'pdf' ? 'editor.office' : 'editor.editOffice')}</button>}
        <Link className="button" to={'/convert?document=' + id}><ArrowLeftRight size={17} />{t('nav.convert')}</Link>
        <button onClick={() => {void showHistory()}} disabled={office}><History size={17} />{t('editor.versions')}</button>
        <a className="button" href={documentURL(id)}><ArrowDownToLine size={17} />{t('download')}</a>
      </div>
    </div>
    <Suspense fallback={<Loading />}>
      {showOffice ? <OfficeEditor key={office ? 'edit' : doc.version.id} id={id} mode={office ? 'edit' : 'view'} onSaved={refreshSaved} onPending={setDirty}
        fallback={preview === 'office' ? <OfficePreviewFallback source={doc} /> : undefined} /> : preview === 'pdf' ? <PDFViewer source={documentURL(id,'preview')} /> : preview === 'image' ?
        <div className="panel image-preview"><img alt={doc.name} src={documentURL(id,'preview')} /></div> : preview === 'text' || preview === 'markdown' ?
        <TextEditor key={versionEpoch} document={doc} readOnly={ft?.edit !== 'text'} markdown={preview === 'markdown'} update={setDoc} onDirty={setDirty} maxBytes={caps.maxTextBytes} /> :
        <div className="panel empty"><span className="tool-icon neutral"><FileIcon format={doc.format} /></span><div><strong>{t('editor.unavailable')}</strong><p>{t('editor.unavailableDescription')}</p></div></div>}
    </Suspense>
    {history && <CloseableDialog title={t('editor.versions')} close={() => { if (!busy) {setHistory(undefined);setRestore(undefined)} }}>
      <Alert code={historyError} />
      {restore ? <div className="field-stack"><p>{t('editor.confirmRestore')}</p><div className="dialog-buttons">
        <button onClick={() => setRestore(undefined)} disabled={busy}>{t('cancel')}</button><button className="primary" disabled={busy || dirty} onClick={() => {void restoreVersion()}}>{t('editor.restore')}</button>
      </div></div> : history.length ? <div className="version-list">{history.map((item,index) => <div className="version-row" key={item.id}>
        <div><strong>{new Date(item.created).toLocaleString(i18n.language)}</strong><p className="muted">{t('editor.versionSource.' + item.source.split(':')[0])} · {bytes(item.size)}</p></div>
        <a className="icon-button" aria-label={t('download')} href={base + '/documents/' + id + '/versions/' + item.id + '/download'}><ArrowDownToLine size={16} /></a>
        <button disabled={index === 0 || dirty} onClick={() => setRestore(item)}>{t('editor.restore')}</button>
      </div>)}</div> : !historyError && <Loading />}
    </CloseableDialog>}
  </>
}
