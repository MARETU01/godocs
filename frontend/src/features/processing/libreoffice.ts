import { zipEntries } from './files'
import { MAX_OUTPUT } from './limits'

const parts: Record<string, string> = {
  docx: 'word/document.xml',
  xlsx: 'xl/workbook.xml',
  pptx: 'ppt/presentation.xml',
}

let openFrames = 0
let spare: {runtime: ReturnType<typeof createFrame>; timer: number} | undefined

function createFrame() {
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.title = 'LibreOffice'
  frame.src = __GODOCS_ENGINES__.libreOfficeFrame
  const control = new AbortController()
  const {signal} = control
  const ready = Promise.withResolvers<void>()
  void ready.promise.catch(()=>undefined)
  openFrames++
  signal.addEventListener('abort',()=>{
    openFrames--
    frame.remove()
    ready.reject(signal.reason)
  },{once:true})
  window.addEventListener('message', event=>{
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return
    const data = event.data
    if (data?.type === 'libreoffice:ready') ready.resolve()
    if (data?.type === 'libreoffice:failed') {
      control.abort(new Error(['limit','format','unavailable'].includes(data.error) ? data.error : 'processing'))
    }
  },{signal})
  frame.addEventListener('error',()=>control.abort(new Error('unavailable')),{signal})
  window.addEventListener('pagehide',()=>control.abort(),{once:true,signal})
  document.body.append(frame)
  return {frame,ready:ready.promise,signal,close:()=>control.abort()}
}

export function warmLibreOffice() {
  const {connection,deviceMemory} = navigator as Navigator & {
    connection?: {saveData?:boolean; effectiveType?:string}; deviceMemory?:number
  }
  if (openFrames || document.hidden || connection?.saveData ||
      ['slow-2g','2g','3g'].includes(connection?.effectiveType ?? '') || (deviceMemory ?? 4)<4) return
  const runtime = createFrame()
  const timer = window.setTimeout(()=>{
    spare = undefined
    runtime.close()
  },45_000)
  if (spare) window.clearTimeout(spare.timer)
  spare = {runtime,timer}
  runtime.signal.addEventListener('abort',()=>{
    if (spare?.runtime !== runtime) return
    window.clearTimeout(timer)
    spare = undefined
  },{once:true})
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && spare?.runtime === runtime) runtime.close()
  },{signal:runtime.signal})
}

export function prepareLibreOffice(signal: AbortSignal) {
  signal.throwIfAborted()
  const runtime = spare?.runtime
  if (spare) window.clearTimeout(spare.timer)
  spare = undefined
  const selected = runtime && !runtime.signal.aborted ? runtime : createFrame()
  signal.addEventListener('abort',selected.close,{once:true,signal:selected.signal})
  return selected
}

export async function convertLibreOffice(runtime: ReturnType<typeof prepareLibreOffice>, format: string,
  input: Uint8Array<ArrayBuffer>, jobSignal: AbortSignal, onConvert: () => void) {
  let output: Uint8Array<ArrayBuffer>
  try {
    const part = parts[format]
    if (!part || !zipEntries(input).has(part)) throw new Error('format')
    const signal = AbortSignal.any([jobSignal,runtime.signal])
    signal.throwIfAborted()
    let presentationFont: ArrayBuffer | undefined
    if (format === 'pptx') {
      const response = await fetch(__GODOCS_ENGINES__.officeCjkFont,{credentials:'same-origin',redirect:'error',signal})
      if (!response.ok) throw new Error('unavailable')
      presentationFont = await response.arrayBuffer()
    }
    await runtime.ready
    signal.throwIfAborted()
    output = await new Promise<Uint8Array<ArrayBuffer>>((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
      window.addEventListener('message',event=>{
        if (event.origin !== location.origin || event.source !== runtime.frame.contentWindow) return
        const data = event.data
        if (data?.type === 'libreoffice:converting') onConvert()
        if (data?.type !== 'libreoffice:done') return
        const result = data.result
        if (!(result instanceof Uint8Array) || !(result.buffer instanceof ArrayBuffer) || !result.byteLength) reject(new Error('processing'))
        else if (result.byteLength > MAX_OUTPUT) reject(new Error('limit'))
        else resolve(new Uint8Array(result.buffer,result.byteOffset,result.byteLength))
      },{signal:runtime.signal})
      const transfer = presentationFont ? [input.buffer,presentationFont] : [input.buffer]
      runtime.frame.contentWindow!.postMessage({type:'libreoffice:convert',format,input:input.buffer,presentationFont},location.origin,transfer)
    })
  } finally {
    runtime.close()
  }

  const {loadPDF} = await import('../pdf/document')
  const signal = jobSignal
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
