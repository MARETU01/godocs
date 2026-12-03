import { convertPandoc, initializePandoc } from '#pandoc-runtime'

type Request = { jobId: string } & ({action:'initialize'} | {action:'convert'; payload:{operation:string; data:Uint8Array<ArrayBuffer>}})
const worker = self as unknown as {
  onmessage: (event: MessageEvent<Request>) => void;
  postMessage(data: unknown, transfer?: Transferable[]): void;
}
worker.onmessage = async ({data: request}) => {
  const {jobId} = request
  try {
    if (request.action === 'initialize') {
      await initializePandoc()
      worker.postMessage({jobId,status:'resolve',data:null})
      return
    }
    const data = await convertPandoc(request.payload.operation, request.payload.data)
    worker.postMessage({jobId, status:'resolve', data}, [data.buffer])
  } catch (error) {
    worker.postMessage({jobId, status:'reject', data:error instanceof Error ? error.message : 'processing'})
  }
}
