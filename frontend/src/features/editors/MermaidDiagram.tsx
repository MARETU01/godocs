import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

let renderQueue = Promise.resolve()

export default function MermaidDiagram({source}: {source:string}) {
  const {t} = useTranslation()
  const id = useId().replaceAll(':','').replaceAll('«','').replaceAll('»','')
  const [result,setResult] = useState<{url?:string; failed?:boolean}>()
  useEffect(() => {
    let cancelled = false
    let url:string | undefined
    setResult(undefined)
    renderQueue = renderQueue.then(async () => {
      if (cancelled) return
      try {
        if (source.length>16000) throw new Error('Diagram limit')
        const {default:mermaid} = await import('mermaid')
        if (cancelled) return
        mermaid.initialize({startOnLoad:false,securityLevel:'strict',flowchart:{htmlLabels:false},maxTextSize:16000,suppressErrorRendering:true})
        const {svg} = await mermaid.render('diagram-'+id,source)
        if (!cancelled) {
          url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
          setResult({url})
        }
      } catch {if (!cancelled) setResult({failed:true})}
    })
    return () => {cancelled=true;if(url) URL.revokeObjectURL(url)}
  },[id,source])
  return result?.url ? <img className="diagram" src={result.url} alt={t('editor.diagram')}/> : <code>{result?.failed ? t('editor.diagramError') : t('loading')}</code>
}
