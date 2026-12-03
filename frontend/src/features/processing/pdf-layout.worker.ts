import { analyzePage, layoutText } from './pdf-layout'
import { wordLayout } from './pdf-word'
import type { PageInput, PDFPageLayout } from './pdf-layout-model'

type Request = { jobId:string } & (
  { action:'page'; payload:{ page:PageInput; mode:'layout'|'image'|'text' } } |
  { action:'finish'; payload:{ pictures:boolean } }
)
const worker = self as unknown as {
  onmessage: (event: MessageEvent<Request>) => void
  postMessage: (data:unknown, transfer?:Transferable[]) => void
}
const pages: PDFPageLayout[]=[]
worker.onmessage = ({data:request}) => {
  const {jobId}=request
  try {
    if (request.action==='finish') {
      const output=wordLayout(pages,request.payload.pictures)
      worker.postMessage({jobId,status:'resolve',data:output},[output.buffer])
      return
    }
    const {page,mode}=request.payload
    if (mode==='image') {
      pages.push({ width:page.width,height:page.height,rotation:page.rotation,left:0,right:0,top:0,bottom:0,
        columns:[{ x:0,width:page.width,blocks:page.images }] })
      worker.postMessage({jobId,status:'resolve',data:''})
      return
    }
    const layout=analyzePage(page)
    if (mode==='layout') pages.push(layout)
    worker.postMessage({jobId,status:'resolve',data:layoutText(layout)})
  } catch (error) {
    worker.postMessage({jobId,status:'reject',data:error instanceof Error ? error.message : 'processing'})
  }
}
