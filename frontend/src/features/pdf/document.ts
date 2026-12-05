import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import type { DocumentInitParameters } from 'pdfjs-dist/types/src/display/api'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { isolatedWorkerURL } from '../processing/worker-client'

GlobalWorkerOptions.workerSrc = isolatedWorkerURL(worker)

export function loadPDF(options: DocumentInitParameters) {
  const root = new URL(__GODOCS_ENGINES__.pdfRoot + '/', location.origin).href
  return getDocument({
    cMapUrl:root+'cmaps/', cMapPacked:true, standardFontDataUrl:root+'standard_fonts/',
    wasmUrl:root+'wasm/', iccUrl:root+'iccs/',
    enableXfa:false, disableAutoFetch:true, disableStream:true, useSystemFonts:true,
    maxImageSize:16_000_000, canvasMaxAreaInBytes:64_000_000, ...options,
  })
}
