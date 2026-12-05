import {useEffect, useEffectEvent, useRef, useState, type ReactNode} from 'react'
import {useTranslation} from 'react-i18next'
import {Alert, Loading} from '../../components/common'
import {errorCode, revisionBytes, saveOffice, type Document} from '../../services/api'
import {canStartOffice} from '../processing/providers'
import type {SaveState} from '../workbench/session'

const browserLimit = 64 * 1024 * 1024
const wait = 90_000
const backgroundGrace = 30_000

export default function OfficeEditor({source,mime,maxBytes,visible,onSaved,onStatus,onIdle}: {
  source:Document; mime:string; maxBytes:number; visible:boolean; onSaved:(doc:Document)=>void;
  onStatus:(status:SaveState)=>void; onIdle:()=>void;
}) {
  const {t} = useTranslation()
  const [initial,setInitial] = useState(source)
  const [attempt,setAttempt] = useState(0)
  const [ready,setReady] = useState(false)
  const [dirty,setDirty] = useState(false)
  const [saving,setSaving] = useState(false)
  const [saved,setSaved] = useState(false)
  const [startupError,setStartupError] = useState<string>()
  const [saveError,setSaveError] = useState<string>()
  const [inputError,setInputError] = useState(false)
  const [unsaved,setUnsaved] = useState<ArrayBuffer>()
  const frame = useRef<HTMLIFrameElement>(null)
  const revision = useRef(initial.version.id)
  const sequence = useRef(0)
  const activity = useRef(0)
  const safeActivity = useRef(0)
  const modified = useRef(false)
  const pending = useRef<{request:number; timer:number; activity:number} | undefined>(undefined)
  const available = canStartOffice() && self.crossOriginIsolated && typeof SharedArrayBuffer === 'function'
  const exceedsLimit = initial.version.size > Math.min(browserLimit,maxBytes)
  const receivedRevision = useEffectEvent(onSaved)
  const reportStatus = useEffectEvent(onStatus)
  const saveFromFrame = useEffectEvent(() => save())
  const releaseIfIdle = useEffectEvent(() => {
    if (!visible && !dirty && !saving && !modified.current && activity.current === safeActivity.current) onIdle()
  })

  useEffect(()=>{
    reportStatus(saving ? 'saving' : dirty ? saveError ? 'failed' : 'unsaved' : 'saved')
  },[dirty,saving,saveError])

  useEffect(()=>{
    if (visible || dirty || saving) return
    const timer = window.setTimeout(releaseIfIdle,backgroundGrace)
    return () => window.clearTimeout(timer)
  },[visible,dirty,saving])

  useEffect(()=>{
    if (!available || exceedsLimit) return
    const controller = new AbortController()
    const windowSource = frame.current?.contentWindow
    const startupTimer = window.setTimeout(()=>{setStartupError('unavailable');controller.abort()},wait)
    const input = revisionBytes({document:initial.id,version:initial.version.id,size:initial.version.size},controller.signal).catch(cause=>{
      if (!controller.signal.aborted) {
        window.clearTimeout(startupTimer)
        setStartupError(errorCode(cause))
        controller.abort()
      }
      return undefined
    })
    let opening = false
    let generation = 0
    async function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== windowSource || controller.signal.aborted || !event.data) return
      const message = event.data
      if (message.type === 'office:ready' && !opening) {
        opening = true
        try {
          const bytes = await input
          if (bytes && !controller.signal.aborted) windowSource?.postMessage({type:'office:open',format:initial.format,bytes:bytes.buffer},location.origin,[bytes.buffer])
        } catch (cause) {
          window.clearTimeout(startupTimer)
          if (!controller.signal.aborted) setStartupError(errorCode(cause))
        }
      } else if (message.type === 'office:opened') {
        window.clearTimeout(startupTimer)
        setReady(true)
      } else if (message.type === 'office:activity') {
        activity.current++
      } else if (message.type === 'office:modified') {
        generation = message.generation
        modified.current = true
        setDirty(true)
        setSaved(false)
        setInputError(false)
      } else if (message.type === 'office:input-error') {
        setInputError(true)
      } else if (message.type === 'office:request-save') {
        saveFromFrame()
      } else if (message.type === 'office:error' && message.request === undefined) {
        window.clearTimeout(startupTimer)
        setStartupError('unavailable')
        controller.abort()
      } else if (pending.current && message.request === pending.current.request &&
          (message.type === 'office:saved' || message.type === 'office:error')) {
        const operation = pending.current
        pending.current = undefined
        window.clearTimeout(operation.timer)
        try {
          if (!(message.bytes instanceof ArrayBuffer) || !message.bytes.byteLength) {setSaveError('processing');return}
          setUnsaved(message.bytes)
          if (message.bytes.byteLength > maxBytes) {setSaveError('limit');return}
          const result = await saveOffice(initial.id,revision.current,mime,message.bytes,controller.signal)
          if (controller.signal.aborted) return
          revision.current = result.version.id
          receivedRevision(result)
          setUnsaved(undefined)
          if (message.generation === generation) {
            modified.current = false
            if (operation.activity === activity.current) safeActivity.current = operation.activity
            setDirty(false)
            setSaved(true)
          }
        } catch (cause) {
          if (!controller.signal.aborted) setSaveError(errorCode(cause))
        } finally {
          if (!controller.signal.aborted) setSaving(false)
        }
      }
    }
    window.addEventListener('message',receive)
    return () => {
      controller.abort()
      window.removeEventListener('message',receive)
      window.clearTimeout(startupTimer)
      window.clearTimeout(pending.current?.timer)
      pending.current = undefined
    }
  },[initial,available,exceedsLimit,attempt,maxBytes,mime])

  function save() {
    if (!ready || !dirty || saving || startupError || pending.current || !frame.current?.contentWindow) return
    const request = ++sequence.current
    const timer = window.setTimeout(()=>{
      pending.current = undefined
      setSaving(false)
      setSaveError('localTimeout')
    },wait)
    pending.current = {request,timer,activity:activity.current}
    onStatus('saving')
    setSaveError(undefined)
    setInputError(false)
    setSaving(true)
    frame.current.contentWindow.postMessage({type:'office:save',request},location.origin)
  }

  function download() {
    if (!unsaved) return
    const url = URL.createObjectURL(new Blob([unsaved],{type:mime}))
    const link = document.createElement('a')
    link.href = url
    link.download = source.name
    link.click()
    window.setTimeout(()=>URL.revokeObjectURL(url),1000)
  }

  let status: ReactNode
  if (saving) status = t('editor.saving')
  else if (saveError) status = t('editor.officeSaveFailed')
  else if (dirty) status = t('editor.unsaved')
  else if (saved) status = t('editor.officeCommitted')
  else status = t('editor.officeSave')

  if (!available) return <div className="panel office-panel"><Alert code="officeBrowser" /></div>
  if (exceedsLimit) return <div className="panel office-panel"><Alert code="limit" /></div>

  function retry() {
    if (dirty && !window.confirm(t('editor.officeLeave'))) return
    setStartupError(undefined)
    setSaveError(undefined)
    setInputError(false)
    setReady(false)
    setDirty(false)
    setSaved(false)
    setUnsaved(undefined)
    modified.current = false
    activity.current = 0
    safeActivity.current = 0
    revision.current = source.version.id
    setInitial(source)
    setAttempt(value=>value+1)
  }

  return <div className="panel office-panel">
    <div className="editor-toolbar">
      <p className="muted" role="status">{status}</p>
      <div className="button-row">
        {saveError && unsaved && <button onClick={download}>{t('editor.officeDownloadCopy')}</button>}
        <button className="primary" onClick={save} disabled={!ready || !dirty || saving || !!startupError}>{t('save')}</button>
      </div>
    </div>
    <Alert code={startupError ?? saveError ?? (inputError ? 'officeInput' : undefined)} />
    {startupError ? <button onClick={retry}>{t('retry')}</button> : !ready && <Loading />}
    <div className="office-frame" data-ready={ready} data-modified={dirty} hidden={!!startupError && !dirty}>
      {(!startupError || dirty) && <iframe key={attempt} ref={frame} title={t('editor.editOffice')} src={__GODOCS_ENGINES__.officeEditorFrame}
        sandbox="allow-same-origin allow-scripts" allow="clipboard-read; clipboard-write" />}
    </div>
  </div>
}
