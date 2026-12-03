import { useEffect, useEffectEvent, useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Loading } from '../../components/common'
import { errorCode, officeStatus, openOffice, type OfficeMode } from '../../services/api'

type OfficeInstance = { destroyEditor(): void }
type OfficeAPI = { DocEditor: new (target: string, config: Record<string,unknown>) => OfficeInstance }
type OfficeWindow = Window & { DocsAPI?: OfficeAPI }

const scripts = new Map<string, Promise<OfficeAPI>>()

function loadOffice(url: string): Promise<OfficeAPI> {
  const existing = scripts.get(url)
  if (existing) return existing
  const result = new Promise<OfficeAPI>((resolve,reject) => {
    const script = document.createElement('script')
    script.src = url
    script.referrerPolicy = 'no-referrer'
    const failed = () => {script.remove();reject(new Error('Document editor load failed'))}
    const timeout = window.setTimeout(failed,20000)
    script.onload = () => {
      window.clearTimeout(timeout)
      const api = (window as OfficeWindow).DocsAPI
      if (api) resolve(api)
      else failed()
    }
    script.onerror = () => {window.clearTimeout(timeout);failed()}
    document.head.append(script)
  })
  scripts.set(url,result)
  void result.catch(() => scripts.delete(url))
  return result
}

export default function OfficeEditor({id,mode,fallback,onSaved,onPending}: {
  id:string; mode:OfficeMode; fallback?:ReactNode; onSaved:()=>void; onPending:(value:boolean)=>void;
}) {
  const {t,i18n} = useTranslation()
  const [editLanguage] = useState(i18n.language)
  const language = mode === 'edit' ? editLanguage : i18n.language
  const target = 'office-' + useId().replace(/[^a-zA-Z0-9_-]/g,'')
  const [error,setError] = useState<string>()
  const [ready,setReady] = useState(false)
  const [modified,setModified] = useState(false)
  const [attempt,setAttempt] = useState(0)
  const [pending,setPending] = useState(false)
  const [committed,setCommitted] = useState(false)
  const [failed,setFailed] = useState(false)
  const changed = useEffectEvent(onSaved)
  const pendingChanged = useEffectEvent(onPending)

  useEffect(() => {
    const controller = new AbortController()
    let office: OfficeInstance | undefined
    let timer: number | undefined
    let readyTimeout: number | undefined
    void (async () => {
      try {
        const data = await openOffice(id,language,mode,controller.signal)
        const api = await loadOffice(data.script)
        if (controller.signal.aborted) return
        readyTimeout = window.setTimeout(()=>setError('unavailable'),45000)
        office = new api.DocEditor(target, {...data.config, events: {
          onDocumentReady: () => {window.clearTimeout(readyTimeout);setReady(true);setError(undefined)},
          onDocumentStateChange: (event: {data?: boolean}) => {
            setModified(Boolean(event.data))
            if (event.data) {setPending(true);setCommitted(false)}
          },
          onError: () => setError('processing'),
        }})
        let revision = data.revision
        async function refresh() {
          try {
            const next = await officeStatus(data.session,controller.signal)
            setFailed(next.failed)
            if (next.revision !== revision) {
              revision = next.revision
              setCommitted(true)
              setPending(false)
              changed()
            }
          } catch (cause) {
            if (!controller.signal.aborted && errorCode(cause) === 'notFound') setFailed(true)
          } finally {
            if (!controller.signal.aborted) timer = window.setTimeout(()=>{void refresh()},1600)
          }
        }
        if (mode === 'edit') timer = window.setTimeout(()=>{void refresh()},1600)
      } catch (cause) {if (!controller.signal.aborted) setError(errorCode(cause))}
    })()
    return () => {controller.abort();window.clearTimeout(timer);window.clearTimeout(readyTimeout);office?.destroyEditor()}
  },[id,target,language,mode,attempt])

  useEffect(() => {
    pendingChanged(modified || pending)
    return () => pendingChanged(false)
  },[modified,pending])

  return <div className="panel office-panel">
    {mode === 'edit' && <p className="muted" role="status">{t(failed ? 'editor.officeSaveFailed' : modified ? 'editor.unsaved' : pending ? 'editor.officeSync' : committed ? 'editor.officeCommitted' : 'editor.officeSave')}</p>}
    <Alert code={error} />
    {error ? <><button onClick={() => {
      if ((pending || modified) && !window.confirm(t('editor.officeLeave'))) return
      setError(undefined);setReady(false);setModified(false);setPending(false);setFailed(false);setCommitted(false);setAttempt(x=>x+1)
    }}>{t('retry')}</button>{mode === 'view' && fallback}</> : !ready && <Loading />}
    <div key={attempt} className="office-frame" hidden={Boolean(error)} data-ready={ready} data-modified={modified}><div id={target} /></div>
  </div>
}
