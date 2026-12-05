import { AnnotationMode } from 'pdfjs-dist'
import type { PDFPageProxy } from 'pdfjs-dist'
import type { TaskRequest } from '../../services/api'
import { loadPDF } from '../pdf/document'
import { archive, textBytes, word } from './files'
import { MAX_DIMENSION, MAX_OUTPUT, MAX_PAGES, MAX_PIXELS, MAX_TEXT } from './limits'
import { canvasFor, encodeCanvas } from './canvas'
import type { OCR, Report } from './ocr'
import { EngineWorker, isolatedWorkerURL } from './worker-client'
import layoutWorker from './pdf-layout.worker.ts?worker&url'
import { extractPage } from './pdf-extract'
import { ocrSpans } from './pdf-ocr-layout'
import { bottom, encloses, middle, right } from './pdf-layout-model'
import type { Box, ImageBlock, PageInput } from './pdf-layout-model'

export function pageNumbers(spec: string | undefined, count: number) {
  if (!spec) {
    if (count > MAX_PAGES) throw new Error('limit')
    return Array.from({length:count}, (_, i) => i + 1)
  }
  if (spec.length > 250 || !/^[1-9]\d{0,3}(-[1-9]\d{0,3})?(,[1-9]\d{0,3}(-[1-9]\d{0,3})?)*$/.test(spec)) throw new Error('invalid')
  const pages = new Set<number>()
  for (const range of spec.split(',')) {
    const [first,last = first] = range.split('-').map(Number) as [number, number?]
    if (last < first || last > count) throw new Error('invalid')
    for (let page = first; page <= last; page++) {
      pages.add(page)
      if (pages.size > MAX_PAGES) throw new Error('limit')
    }
  }
  return [...pages]
}

async function render(page: PDFPageProxy, dpi: number, type: 'image/png' | 'image/jpeg', signal: AbortSignal, crop?: Box, fullPage = false) {
  const scale = crop ? Math.min(dpi/72, (MAX_DIMENSION-1)/Math.max(crop.width,crop.height),
    Math.sqrt((MAX_PIXELS-2*MAX_DIMENSION)/(crop.width*crop.height))) : dpi/72
  const viewport = page.getViewport({scale})
  const width = crop ? crop.width*scale : viewport.width
  const height = crop ? crop.height*scale : viewport.height
  const canvas = canvasFor(Math.ceil(width), Math.ceil(height))
  try {
    const drawing = page.render({canvas, viewport, background:'#fff',
      ...(crop ? {transform:[1,0,0,1,-crop.x*scale,-crop.y*scale],
        annotationMode:fullPage ? AnnotationMode.ENABLE : AnnotationMode.DISABLE} : {})})
    const stop = () => drawing.cancel()
    signal.addEventListener('abort', stop, {once:true})
    try {
      if (signal.aborted) stop()
      await drawing.promise
      signal.throwIfAborted()
      return {bytes:await encodeCanvas(canvas, type, fullPage ? .95 : undefined),scale}
    } finally { signal.removeEventListener('abort', stop) }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

function mostOf(a: Box,b: Box) {
  return Math.max(0,Math.min(right(a),right(b))-Math.max(a.x,b.x))*
    Math.max(0,Math.min(bottom(a),bottom(b))-Math.max(a.y,b.y)) >= a.width*a.height*.86
}

function distinct(regions: Box[]) {
  const keep: Box[]=[]
  for (const region of regions.sort((a,b)=>b.width*b.height-a.width*a.height)) {
    if (!keep.some(existing=>mostOf(region,existing))) keep.push(region)
  }
  return keep
}

export async function processPDF(input: Uint8Array<ArrayBuffer>, request: TaskRequest, ocr: OCR, signal: AbortSignal, report: Report) {
  const image = request.operation === 'pdf-png' ? 'png' : request.operation === 'pdf-jpg' ? 'jpg' : undefined
  const dpi = request.dpi ?? 144
  if (!Number.isInteger(dpi) || dpi < 72 || dpi > 250) throw new Error('invalid')
  if (request.pdfWordMode && (request.operation!=='pdf-docx' || !['layout','image','text'].includes(request.pdfWordMode))) throw new Error('invalid')
  const mode = request.operation==='pdf-docx' ? request.pdfWordMode ?? 'layout' : 'text'
  const loading = loadPDF({data:input, stopAtErrors:true, fontExtraProperties:!image && mode!=='image'})
  let destruction: Promise<void> | undefined
  const destroy = () => { destruction ??= loading.destroy().catch(() => {}) }
  signal.addEventListener('abort', destroy, {once:true})
  if (signal.aborted) destroy()
  const images: Record<string, Uint8Array> = {}
  const text: string[] = []
  let size = 0, textSize = 0
  let confidence:number|undefined
  let worker: EngineWorker|undefined
  try {
    const pdf = await loading.promise
    const pages = pageNumbers(request.pages, pdf.numPages)
    for (const [index,number] of pages.entries()) {
      signal.throwIfAborted()
      const page = await pdf.getPage(number)
      try {
        if (image) {
          report('rendering', index/pages.length)
          const {bytes} = await render(page, dpi, image === 'png' ? 'image/png' : 'image/jpeg', signal)
          size += bytes.byteLength
          if (size > MAX_OUTPUT) throw new Error('limit')
          images['page-' + String(number).padStart(4,'0') + '.' + image] = bytes
        } else {
          worker ??= new EngineWorker(new Worker(isolatedWorkerURL(layoutWorker),{type:'module'}),signal)
          const viewport=page.getViewport({scale:1})
          const full={x:0,y:0,width:viewport.width,height:viewport.height}
          const layout: PageInput={width:full.width,height:full.height,rotation:viewport.rotation,sourceNumber:number,spans:[],rules:[],images:[]}
          async function capture(region: Box, whole: boolean) {
            report('rendering',index/pages.length)
            const {bytes}=await render(page,whole ? request.dpi ?? 200 : Math.max(144,dpi),
              whole ? 'image/jpeg' : 'image/png',signal,region,whole)
            size+=bytes.byteLength
            if (size>MAX_OUTPUT-256*1024) throw new Error('limit')
            const item: ImageBlock={...region,kind:'image',bytes,extension:whole ? 'jpg' : 'png'}
            layout.images.push(item)
          }
          if (mode==='image') await capture(full,true)
          else {
            report('extracting',index/pages.length)
            const extracted=await extractPage(page,signal)
            layout.spans=extracted.spans
            layout.rules=mode==='layout' ? extracted.rules : []
            textSize+=extracted.length
            const empty=!layout.spans.some(span=>span.text.trim())
            const scans=empty ? [full] : distinct(extracted.regions.filter(region=>
              region.width>=full.width*.37 && region.height>=full.height*.17)).slice(0,8)
            const digital=layout.spans.slice()
            for (const [id,region] of scans.entries()) {
              report('rendering',index/pages.length)
              const scan=await render(page,Math.max(dpi,180),'image/png',signal,region)
              const result=await ocr.recognizeLayout(scan.bytes)
              const recognized=ocrSpans(result.tsv ?? '',region,scan.scale,id,digital)
              if (recognized.spans.length) {
                layout.spans.push(...recognized.spans)
                confidence=Math.min(confidence ?? 100,recognized.low)
                textSize+=result.text.length
              }
              if (textSize>MAX_TEXT || layout.spans.length>22_000) throw new Error('limit')
            }
            if (mode==='layout') {
              const figures=distinct([...extracted.regions.filter(region=>!scans.some(scan=>mostOf(region,scan)) ||
                scans.length===1 && empty && !layout.spans.length),...extracted.graphics]).filter(region=>
                !layout.spans.some(span=>encloses(region,middle(span),span.baseline-1)))
              // Cropped rotated labels preserve their appearance without
              // rotating otherwise editable page paragraphs.
              const turned=layout.spans.filter(span=>Math.abs(span.angle)>.2 && span.text.trim())
              layout.spans=layout.spans.filter(span=>!turned.includes(span))
              for (const region of distinct([...figures,...turned]).slice(0,64)) await capture(region,false)
            }
          }
          if (textSize>MAX_TEXT) throw new Error('limit')
          report('localConverting',index/pages.length,confidence)
          const line=await worker.call<string>('page',{page:layout,mode},undefined,layout.images.map(item=>item.bytes.buffer))
          text.push(line)
        }
      } finally { page.cleanup() }
    }
    signal.throwIfAborted()
    if (image) return archive(images)
    if (mode==='layout' || mode==='image') return await worker!.call<Uint8Array<ArrayBuffer>>('finish',{pictures:mode==='image'})
    if (!text.some(Boolean)) throw new Error('noText')
    if (request.operation === 'pdf-docx') return word(text)
    const body = text.join('\n\n')
    return textBytes(request.operation === 'pdf-md' ? '~~~text\n' + body.replaceAll('~~~','~ ~ ~') + '\n~~~\n' : body + '\n')
  } finally {
    worker?.stop()
    signal.removeEventListener('abort', destroy)
    destroy()
    await destruction
  }
}
