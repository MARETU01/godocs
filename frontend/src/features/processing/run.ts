import { revisionBytes } from '../../services/api'
import type { TaskRequest } from '../../services/api'
import { archive, checkOutput, textBytes, word } from './files'
import { MAX_FILES, MAX_INPUT, MAX_OUTPUT, MAX_TEXT, MAX_TOTAL_INPUT } from './limits'
import { OCR } from './ocr'
import type { Report } from './ocr'
import { EngineWorker } from './worker-client'
import { canvasFor, encodeCanvas } from './canvas'
import { convertLibreOffice, prepareLibreOffice } from './libreoffice'

export interface PinnedInput {
  document: string; version: string; format: string; name: string; size: number; sha256: string
}
export interface BrowserRun { request: TaskRequest; inputs: PinnedInput[]; output: string }

async function imagePNG(data: Uint8Array<ArrayBuffer>, signal: AbortSignal) {
  const url = URL.createObjectURL(new Blob([data]))
  const image = new Image()
  const abort = () => { image.removeAttribute('src') }
  signal.addEventListener('abort',abort,{once:true})
  try {
    signal.throwIfAborted()
    image.src = url
    await image.decode()
    signal.throwIfAborted()
    const canvas = canvasFor(image.naturalWidth,image.naturalHeight)
    try {
      const context = canvas.getContext('2d')
      if (!context) throw new Error('processing')
      context.fillStyle = '#fff'
      context.fillRect(0,0,canvas.width,canvas.height)
      context.drawImage(image,0,0)
      return await encodeCanvas(canvas,'image/png')
    } finally {
      canvas.width = 0
      canvas.height = 0
    }
  } finally {
    abort()
    signal.removeEventListener('abort',abort)
    URL.revokeObjectURL(url)
  }
}

function fileName(name: string, extension: string) {
  const stem = name.replace(/\.[a-z0-9]{1,8}$/i,'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').replace(/^[. ]+|[. ]+$/g,'')
  return (stem.slice(0,115) || 'result') + '.' + extension
}

export async function runBrowser(run: BrowserRun, jobSignal: AbortSignal, report: Report) {
  const {request,inputs,output} = run
  if (!inputs.length || inputs.length > MAX_FILES ||
      inputs.some(input=>!Number.isSafeInteger(input.size) || input.size < 0 || input.size > MAX_INPUT) ||
      inputs.reduce((sum,input)=>sum+input.size,0) > MAX_TOTAL_INPUT) throw new Error('limit')

  const scope = new AbortController()
  const signal = AbortSignal.any([jobSignal,scope.signal])
  let pandoc: EngineWorker | undefined
  let office: ReturnType<typeof prepareLibreOffice> | undefined
  const ocr = new OCR(request.language ?? 'eng',signal,report)
  const parts: Record<string, Uint8Array> = {}
  let total = 0
  let result: Uint8Array<ArrayBuffer> | undefined
  let name = fileName(request.filename ?? inputs[0]!.name, inputs.length > 1 ? 'zip' : output)
  try {
    for (const [index,input] of inputs.entries()) {
      signal.throwIfAborted()
      report('localReading',index/inputs.length)
      if (request.providerId === 'libreoffice-wasm') office = prepareLibreOffice(signal)
      let initialization: Promise<unknown> | undefined
      if (request.providerId === 'pandoc-wasm' && !pandoc) {
        report('localInitializing')
        pandoc = new EngineWorker(new Worker(new URL('./pandoc.worker.ts',import.meta.url),{type:'module'}),signal)
        initialization = pandoc.call('initialize', {})
      }
      const [data] = await Promise.all([revisionBytes(input,signal),initialization])
      if (globalThis.crypto?.subtle) {
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',data))
        if (Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('') !== input.sha256) throw new Error('revisionUnavailable')
      }
      switch (request.providerId) {
        case 'pandoc-wasm':
          if (!pandoc) throw new Error('unavailable')
          report('localConverting',index/inputs.length)
          result = await pandoc.call<Uint8Array<ArrayBuffer>>('convert', {operation:request.operation,data}, undefined, [data.buffer])
          break
        case 'libreoffice-wasm':
          if (!office) throw new Error('unavailable')
          report('localInitializing')
          result = await convertLibreOffice(office,input.format,data,signal,()=>report('localConverting',index/inputs.length))
          break
        case 'tesseract-wasm': {
          const text = await ocr.recognize(await imagePNG(data,signal))
          if (!text) throw new Error('noText')
          result = output === 'docx' ? word([text]) : textBytes(text+'\n')
          break
        }
        case 'pdfjs':
        case 'pdfjs-ocr':
          result = await (await import('./pdf')).processPDF(data,request,ocr,signal,report)
          break
        case 'text-docx':
          if (data.byteLength > MAX_TEXT) throw new Error('limit')
          result = word([new TextDecoder('utf-8',{fatal:true}).decode(data)])
          break
        default: throw new Error('unavailable')
      }
      checkOutput(result, 'result.'+output)
      total += result.byteLength
      if (total > MAX_OUTPUT) throw new Error('limit')
      if (inputs.length > 1) parts[String(index+1).padStart(2,'0')+'-'+fileName(input.name,output)] = result
    }
    if (inputs.length > 1) result = archive(parts)
    else name = fileName(request.filename ?? inputs[0]!.name, output)
    if (!result) throw new Error('processing')
    signal.throwIfAborted()
    return {name,blob:new Blob([result], {type:'application/octet-stream'})}
  } finally {
    scope.abort()
    office?.close()
    pandoc?.stop()
    ocr.close()
  }
}
