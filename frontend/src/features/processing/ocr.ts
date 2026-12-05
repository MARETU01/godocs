import { EngineWorker, isolatedWorkerURL } from './worker-client'
import { browserLanguages, MAX_TEXT } from './limits'

export type Report = (stage: string, progress?: number, confidence?: number) => void

export class OCR {
  private worker?: EngineWorker

  constructor(private language: string, private signal: AbortSignal, private report: Report) {}

  private async read(image: Uint8Array<ArrayBuffer>, layout: boolean) {
    if (!browserLanguages.includes(this.language)) throw new Error('invalid')
    this.signal.throwIfAborted()
    if (!this.worker) {
      const root = new URL(__GODOCS_ENGINES__.ocrRoot + '/', location.origin)
      const worker = new EngineWorker(new Worker(isolatedWorkerURL(new URL('worker.min.js', root))), this.signal)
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
    const result = await this.worker.call<{text:string; confidence:number; tsv?:string}>('recognize', {
      image, options:{}, output:{text:true,tsv:layout},
    }, value => this.report('recognizing', value), [image.buffer])
    if (result.text.length > MAX_TEXT || (result.tsv?.length ?? 0) > MAX_TEXT) throw new Error('limit')
    this.report('recognizing', 1, result.confidence)
    return result
  }

  async recognize(image: Uint8Array<ArrayBuffer>) { return (await this.read(image,false)).text.trim() }

  recognizeLayout(image: Uint8Array<ArrayBuffer>) { return this.read(image,true) }

  close() { this.worker?.stop() }
}
