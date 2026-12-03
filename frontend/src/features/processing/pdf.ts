import type { PDFPageProxy } from 'pdfjs-dist'
import type { TaskRequest } from '../../services/api'
import { loadPDF } from '../pdf/document'
import { archive, textBytes, word } from './files'
import { MAX_OUTPUT, MAX_PAGES, MAX_TEXT } from './limits'
import { canvasFor, encodeCanvas } from './canvas'
import type { OCR, Report } from './ocr'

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

async function render(page: PDFPageProxy, dpi: number, type: 'image/png' | 'image/jpeg', signal: AbortSignal) {
  const viewport = page.getViewport({scale:dpi/72})
  const canvas = canvasFor(Math.ceil(viewport.width), Math.ceil(viewport.height))
  try {
    const drawing = page.render({canvas, viewport, background:'#fff'})
    const stop = () => drawing.cancel()
    signal.addEventListener('abort', stop, {once:true})
    try {
      if (signal.aborted) stop()
      await drawing.promise
      signal.throwIfAborted()
      return await encodeCanvas(canvas, type)
    } finally { signal.removeEventListener('abort', stop) }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

async function pageText(page: PDFPageProxy, signal: AbortSignal) {
  const reader = page.streamTextContent().getReader()
  const cancel = () => { void reader.cancel().catch(() => {}) }
  signal.addEventListener('abort', cancel, {once:true})
  const parts: string[] = []
  let size = 0
  try {
    for (;;) {
      signal.throwIfAborted()
      const value = await reader.read()
      if (value.done) break
      for (const item of value.value.items) {
        if (!('str' in item)) continue
        size += item.str.length + 1
        if (size > MAX_TEXT) throw new Error('limit')
        parts.push(item.str, item.hasEOL ? '\n' : ' ')
      }
    }
  } finally {
    signal.removeEventListener('abort', cancel)
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
  return parts.join('').replace(/[ \t]+\n/g,'\n').trim()
}

export async function processPDF(input: Uint8Array<ArrayBuffer>, request: TaskRequest, ocr: OCR, signal: AbortSignal, report: Report) {
  const image = request.operation === 'pdf-png' ? 'png' : request.operation === 'pdf-jpg' ? 'jpg' : undefined
  const dpi = request.dpi ?? 144
  if (!Number.isInteger(dpi) || dpi < 72 || dpi > 250) throw new Error('invalid')
  const loading = loadPDF({data:input, stopAtErrors:true})
  let destruction: Promise<void> | undefined
  const destroy = () => { destruction ??= loading.destroy().catch(() => {}) }
  signal.addEventListener('abort', destroy, {once:true})
  if (signal.aborted) destroy()
  const images: Record<string, Uint8Array> = {}
  const text: string[] = []
  let size = 0
  try {
    const pdf = await loading.promise
    const pages = pageNumbers(request.pages, pdf.numPages)
    for (const [index,number] of pages.entries()) {
      signal.throwIfAborted()
      const page = await pdf.getPage(number)
      try {
        if (image) {
          report('rendering', index/pages.length)
          const bytes = await render(page, dpi, image === 'png' ? 'image/png' : 'image/jpeg', signal)
          size += bytes.byteLength
          if (size > MAX_OUTPUT) throw new Error('limit')
          images['page-' + String(number).padStart(4,'0') + '.' + image] = bytes
        } else {
          report('extracting', index/pages.length)
          let line = ''
          try { line = await pageText(page, signal) }
          catch (error) {
            if (signal.aborted || error instanceof Error && error.message === 'limit') throw error
          }
          if (!line) {
            report('rendering', index/pages.length)
            line = await ocr.recognize(await render(page, dpi, 'image/png', signal))
          }
          size += line.length + 2
          if (size > MAX_TEXT) throw new Error('limit')
          text.push(line)
        }
      } finally { page.cleanup() }
    }
    signal.throwIfAborted()
    if (image) return archive(images)
    if (!text.some(Boolean)) throw new Error('noText')
    if (request.operation === 'pdf-docx') return word(text)
    const body = text.join('\n\n')
    return textBytes(request.operation === 'pdf-md' ? '~~~text\n' + body.replaceAll('~~~','~ ~ ~') + '\n~~~\n' : body + '\n')
  } finally {
    signal.removeEventListener('abort', destroy)
    destroy()
    await destruction
  }
}
