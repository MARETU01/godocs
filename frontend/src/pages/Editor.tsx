import { ArrowDownToLine, ArrowLeftRight, History, PencilLine } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Alert, CloseableDialog, FileIcon, Loading } from '../components/common'
import { useWorkspace } from '../contexts/workspace'
import { base, bytes, documentURL, errorCode, etag, http } from '../services/api'
import type { Document, Version } from '../services/api'

const TextEditor = lazy(() => import('../features/editors/TextEditor'))
const OfficeEditor = lazy(() => import('../features/editors/OfficeEditor'))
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

  useEffect(() => {
    const control = new AbortController()
    void http.get<Document>('/documents/' + id, {signal:control.signal}).then(({data}) => {
      setDoc(data)
      if (data.format) void http.post('/documents/' + id + '/opened', undefined, {signal:control.signal}).catch(() => undefined)
    }).catch((cause: unknown) => {if (!control.signal.aborted) setError(errorCode(cause))})
    return () => control.abort()
  }, [id])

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
  const openOffice = canOffice && (office || ft.preview !== 'pdf')
  const preview = ft?.preview
  return <>
    <div className="page-heading editor-heading">
      <div className="document-title"><span className="tool-icon green"><FileIcon format={doc.format} /></span><div><h1>{doc.name}</h1><p className="muted">{doc.format?.toUpperCase()} · {bytes(doc.version.size)}</p></div></div>
      <div className="button-row">
        {canOffice && preview === 'pdf' && <button onClick={() => setOffice(!office)}><PencilLine size={17} />{t(office ? 'editor.preview' : 'editor.office')}</button>}
        <Link className="button" to={'/convert?document=' + id}><ArrowLeftRight size={17} />{t('nav.convert')}</Link>
        <button onClick={() => {void showHistory()}} disabled={openOffice}><History size={17} />{t('editor.versions')}</button>
        <a className="button" href={documentURL(id)}><ArrowDownToLine size={17} />{t('download')}</a>
      </div>
    </div>
    <Suspense fallback={<Loading />}>
      {openOffice ? <OfficeEditor id={id} /> : preview === 'pdf' ? <PDFViewer url={documentURL(id,'preview')} /> : preview === 'image' ?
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
