import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Loading } from '../../components/common'
import { errorCode, http } from '../../services/api'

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
    script.onload = () => {
      const api = (window as OfficeWindow).DocsAPI
      if (api) resolve(api)
      else reject(new Error('Missing document editor'))
    }
    script.onerror = () => reject(new Error('Document editor load failed'))
    document.head.append(script)
  })
  scripts.set(url,result)
  void result.catch(() => scripts.delete(url))
  return result
}

export default function OfficeEditor({id}: {id: string}) {
  const {t,i18n} = useTranslation()
  const target = 'office-' + useId().replace(/[^a-zA-Z0-9_-]/g,'')
  const [error,setError] = useState<string>()
  const [ready,setReady] = useState(false)
  const [modified,setModified] = useState(false)
  const [attempt,setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let office: OfficeInstance | undefined
    void (async () => {
      try {
        const {data} = await http.post<{script: string; config: Record<string,unknown>}>('/editors/sessions', {document:id,language:i18n.language}, {signal:controller.signal})
        const api = await loadOffice(data.script)
        if (controller.signal.aborted) return
        office = new api.DocEditor(target, {...data.config, events: {
          onDocumentReady: () => setReady(true),
          onDocumentStateChange: (event: {data?: boolean}) => setModified(Boolean(event.data)),
          onError: () => setError('processing'),
        }})
      } catch (cause) {if (!controller.signal.aborted) setError(errorCode(cause))}
    })()
    return () => {controller.abort();office?.destroyEditor()}
  },[id,target,i18n.language,attempt])

  return <div className="panel office-panel">
    <p className="muted">{t('editor.officeSave')}</p>
    <Alert code={error} />
    {error ? <button onClick={() => {setError(undefined);setReady(false);setModified(false);setAttempt(x=>x+1)}}>{t('retry')}</button> : !ready && <Loading />}
    <div className="office-frame" data-ready={ready} data-modified={modified}><div id={target} /></div>
  </div>
}
