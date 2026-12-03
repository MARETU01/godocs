import { ChevronLeft, ChevronRight, Minus, Plus, Search } from 'lucide-react'
import { TextLayer } from 'pdfjs-dist'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Loading } from '../../components/common'
import 'pdfjs-dist/web/pdf_viewer.css'
import { loadPDF } from './document'

function PageCanvas({ pdf, page, zoom, thumbnail = false }: {pdf: PDFDocumentProxy; page: number; zoom: number; thumbnail?: boolean}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [error,setError] = useState(false)
  useEffect(() => {
    const target = canvas.current
    const layer = text.current
    if (!target) return
    let cancelled = false
    let cleanup = () => {}
    setError(false)
    void pdf.getPage(page).then(async pageInfo => {
      if (cancelled) return
      const natural = pageInfo.getViewport({scale:1})
      const scale = Math.min(zoom, 4200 / Math.max(natural.width, natural.height))
      const viewport = pageInfo.getViewport({scale})
      const context = target.getContext('2d')
      if (!context) return
      const ratio = thumbnail ? 1 : Math.min(window.devicePixelRatio||1,2)
      target.width = Math.ceil(viewport.width*ratio)
      target.height = Math.ceil(viewport.height*ratio)
      target.style.width = viewport.width + 'px'
      target.style.height = viewport.height + 'px'
      const drawing = pageInfo.render({ canvas:target, canvasContext:context, viewport, transform:ratio!==1 ? [ratio,0,0,ratio,0,0] : undefined })
      cleanup = () => drawing.cancel()
      await drawing.promise
      if (cancelled || !layer) return
      layer.replaceChildren()
      layer.style.setProperty('--scale-factor',String(scale))
      layer.style.setProperty('--total-scale-factor',String(scale))
      layer.style.width = viewport.width + 'px'
      layer.style.height = viewport.height + 'px'
      const cells = new TextLayer({container:layer,viewport,textContentSource:pageInfo.streamTextContent()})
      cleanup = () => {drawing.cancel();cells.cancel();layer.replaceChildren()}
      await cells.render()
    }).catch(() => {if(!cancelled) setError(true)})
    return () => {cancelled=true;cleanup()}
  },[pdf,page,zoom,thumbnail])
  return <>{error ? <Alert code="processing" /> : null}<div className="pdf-page" aria-hidden={thumbnail || undefined}><canvas ref={canvas} />{!thumbnail && <div ref={text} className="textLayer" />}</div></>
}

export default function PDFViewer({source}: {source: string | Blob}) {
  const {t} = useTranslation()
  const [pdf,setPDF] = useState<PDFDocumentProxy>()
  const [page,setPage] = useState(1)
  const [zoom,setZoom] = useState(1)
  const [error,setError] = useState<string>()
  const [query,setQuery] = useState('')
  const [message,setMessage] = useState('')
  const [searching,setSearching] = useState(false)
  const searchSerial=useRef(0)

  useEffect(() => {
    let cancelled = false
    let loading: ReturnType<typeof loadPDF> | undefined
    setPDF(undefined)
    setError(undefined)
    void (async () => {
      const input = typeof source === 'string' ? {url:source} : {data:await source.arrayBuffer()}
      if (cancelled) return
      loading = loadPDF({...input,maxImageSize:40_000_000,canvasMaxAreaInBytes:-1})
      const doc = await loading.promise
      if (!cancelled) setPDF(doc)
    })().catch(() => {if (!cancelled) setError('pdfRead')})
    return () => {cancelled=true;searchSerial.current++;void loading?.destroy()}
  },[source])

  async function search(event: FormEvent) {
    event.preventDefault()
    if (!pdf || !query.trim()) return
    const request = ++searchSerial.current
    setSearching(true)
    setMessage('')
    const term=query.trim().toLocaleLowerCase()
    try {
      for (let i=0;i<Math.min(pdf.numPages,200);i++) {
        if (request!==searchSerial.current) return
        const candidate=(page-1+i+1)%pdf.numPages+1
        const contents=await (await pdf.getPage(candidate)).getTextContent()
        const joined=contents.items.map(item => 'str' in item ? item.str : '').join(' ').toLocaleLowerCase()
        if (joined.includes(term)) {
          if (request===searchSerial.current) {setPage(candidate);setMessage(t('pdf.found',{page:candidate}))}
          return
        }
      }
      if (request===searchSerial.current) setMessage(t(pdf.numPages>200?'pdf.notFoundLimit':'pdf.notFound'))
    } catch { if (request===searchSerial.current) setMessage(t('error.processing')) }
    finally { if(request===searchSerial.current)setSearching(false) }
  }

  if (error) return <Alert code={error} />
  if (!pdf) return <Loading />
  const thumbs = Array.from({length:Math.min(pdf.numPages,5)},(_,i)=>Math.min(Math.max(1,page-2),Math.max(1,pdf.numPages-4))+i)
  return <section className="panel pdf-panel">
    <div className="editor-toolbar">
      <div className="button-row">
        <button className="icon-button" aria-label={t('previous')} disabled={page<=1} onClick={() => setPage(page-1)}><ChevronLeft size={18} /></button>
        <label className="page-number"><input aria-label={t('pdf.page')} type="number" min={1} max={pdf.numPages} value={page} onChange={event => setPage(Math.max(1,Math.min(pdf.numPages,Number(event.target.value)||1)))} /><span>/ {pdf.numPages}</span></label>
        <button className="icon-button" aria-label={t('next')} disabled={page>=pdf.numPages} onClick={() => setPage(page+1)}><ChevronRight size={18} /></button>
        <button className="icon-button" aria-label={t('pdf.zoomOut')} disabled={zoom<=0.5} onClick={() => setZoom(zoom-0.25)}><Minus size={17} /></button>
        <span>{Math.round(zoom*100)}%</span>
        <button className="icon-button" aria-label={t('pdf.zoomIn')} disabled={zoom>=2} onClick={() => setZoom(zoom+0.25)}><Plus size={17} /></button>
      </div>
      <form className="button-row" onSubmit={search}><input aria-label={t('pdf.search')} placeholder={t('pdf.search')} value={query} maxLength={120} onChange={event => setQuery(event.target.value)} /><button aria-label={t('pdf.search')} className="icon-button" disabled={searching}><Search size={17} /></button></form>
    </div>
    {message && <p className="notice" role="status">{message}</p>}
    <div className="pdf-surface">
      <nav className="thumbnails" aria-label={t('pdf.thumbnails')}>{thumbs.map(n => <button key={n} aria-label={t('pdf.pageLabel',{page:n})} aria-current={n===page ? 'page' : undefined} onClick={() => setPage(n)}><PageCanvas pdf={pdf} page={n} zoom={0.12} thumbnail /><span>{n}</span></button>)}</nav>
      <div className="page-scroll"><PageCanvas key={page+'-'+zoom} pdf={pdf} page={page} zoom={zoom} /></div>
    </div>
  </section>
}
