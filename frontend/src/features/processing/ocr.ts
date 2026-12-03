import { EngineWorker } from './worker-client'
import { browserLanguages, MAX_TEXT } from './limits'

export type Report = (stage: string, progress?: number, confidence?: number) => void

export class OCR {
  private worker?: EngineWorker

  constructor(private language: string, private signal: AbortSignal, private report: Report) {}

  async recognize(image: Uint8Array<ArrayBuffer>) {
    if (!browserLanguages.includes(this.language)) throw new Error('invalid')
    this.signal.throwIfAborted()
    if (!this.worker) {
      const root = new URL(__GODOCS_ENGINES__.ocrRoot + '/', location.origin)
      const worker = new EngineWorker(new Worker(new URL('worker.min.js', root)), this.signal)
      this.worker = worker
      // Tesseract.js 7 worker protocol. Owning the native Worker lets us
      // terminate it during initialization as well as while recognizing.
      this.report('localInitializing')
      await worker.call('load', { options:{lstmOnly:true, corePath:root.href, logging:false} })
      const langs = this.language.split('+')
      await worker.call('loadLanguage', { langs, options:{langPath:root.href, cacheMethod:'none', gzip:true, lstmOnly:true} })
      await worker.call('initialize', {langs, oem:1, config:{}})
    }
    this.report('recognizing', 0)
    const result = await this.worker.call<{text:string; confidence:number}>('recognize', {
      image, options:{}, output:{text:true},
    }, value => this.report('recognizing', value), [image.buffer])
    if (result.text.length > MAX_TEXT) throw new Error('limit')
    this.report('recognizing', 1, result.confidence)
    return result.text.trim()
  }

  close() { this.worker?.stop() }
}
