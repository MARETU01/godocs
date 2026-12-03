import { loadPDF } from '../pdf/document'
import { zipEntries } from './files'
import { MAX_OUTPUT } from './limits'

const parts: Record<string, string> = {
  docx: 'word/document.xml',
  xlsx: 'xl/workbook.xml',
  pptx: 'ppt/presentation.xml',
}

export async function convertLibreOffice(format: string, input: Uint8Array<ArrayBuffer>, signal: AbortSignal, onConvert: () => void) {
  const part = parts[format]
  if (!part || !zipEntries(input).has(part)) throw new Error('format')
  signal.throwIfAborted()
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.title = 'LibreOffice'
  frame.src = __GODOCS_ENGINES__.libreOfficeFrame
  const output = await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    let sent = false
    function finish(error: unknown, data?: Uint8Array<ArrayBuffer>) {
      window.removeEventListener('message', message)
      signal.removeEventListener('abort', abort)
      frame.remove()
      if (data) resolve(data)
      else reject(error)
    }
    function abort() { finish(signal.reason) }
    function message(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return
      const data = event.data
      if (!sent && data?.type === 'libreoffice:ready') {
        sent = true
        try {
          frame.contentWindow?.postMessage({ type: 'libreoffice:convert', format, input: input.buffer }, location.origin, [input.buffer])
        } catch {
          finish(new Error('processing'))
        }
      } else if (sent && data?.type === 'libreoffice:converting') {
        onConvert()
      } else if (sent && data?.type === 'libreoffice:failed') {
        finish(new Error(['limit', 'format', 'unavailable'].includes(data.error) ? data.error : 'processing'))
      } else if (sent && data?.type === 'libreoffice:done') {
        const result = data.result
        if (!(result instanceof Uint8Array) || !(result.buffer instanceof ArrayBuffer) || result.byteLength === 0) finish(new Error('processing'))
        else if (result.byteLength > MAX_OUTPUT) finish(new Error('limit'))
        else finish(null, new Uint8Array(result.buffer, result.byteOffset, result.byteLength))
      }
    }
    frame.addEventListener('error', () => finish(new Error('unavailable')), { once: true })
    window.addEventListener('message', message)
    signal.addEventListener('abort', abort, { once: true })
    document.body.appendChild(frame)
  })

  signal.throwIfAborted()
  const task = loadPDF({ data: output.slice(), stopAtErrors: true })
  const cancel = () => void task.destroy().catch(() => {})
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const pdf = await task.promise
    if (!pdf.numPages) throw new Error('processing')
    await pdf.getPage(1)
  } finally {
    signal.removeEventListener('abort', cancel)
    await task.destroy()
  }
  return output
}
