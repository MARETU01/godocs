export function isolatedWorkerURL(source: string | URL) {
  const url = new URL(source,location.origin)
  // Older GoDocs builds could cache identical worker bytes without the COEP header.
  url.searchParams.set('coep','1')
  return url.href
}

export class EngineWorker {
  private sequence = 0
  private pending?: (code: Error) => void

  constructor(private worker: Worker, private signal: AbortSignal) {
    signal.addEventListener('abort', this.stop, {once:true})
    if (signal.aborted) this.stop()
  }

  stop = () => {
    this.worker.terminate()
    this.signal.removeEventListener('abort', this.stop)
    this.pending?.(new Error('processing'))
  }

  call<T>(action: string, payload: object, progress?: (value: number) => void, transfer: Transferable[] = []) {
    this.signal.throwIfAborted()
    const jobId = String(++this.sequence)
    return new Promise<T>((resolve,reject) => {
      const finish = () => {
        this.pending = undefined
        this.worker.onmessage = null
        this.worker.onerror = null
        this.worker.onmessageerror = null
      }
      const fail = (error: Error) => { finish(); reject(error) }
      this.pending = fail
      this.worker.onerror = event => { event.preventDefault(); fail(new Error('processing')) }
      this.worker.onmessageerror = () => fail(new Error('processing'))
      this.worker.onmessage = ({data}: MessageEvent<{jobId:string; status:string; data: T & {progress?:number}}>) => {
        if (data.jobId !== jobId) return
        if (data.status === 'progress') {
          if (Number.isFinite(data.data.progress)) progress?.(data.data.progress!)
        } else if (data.status === 'resolve') {
          finish()
          resolve(data.data)
        } else if (data.status === 'reject') {
          const code: unknown = data.data
          fail(new Error(code === 'limit' || code === 'format' || code === 'noText' ? code : 'processing'))
        }
      }
      try { this.worker.postMessage({workerId:'godocs', jobId, action, payload}, transfer) }
      catch { fail(new Error('processing')) }
    })
  }
}
