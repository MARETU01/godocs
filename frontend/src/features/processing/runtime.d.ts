declare const __GODOCS_ENGINES__: {
  ocrRoot: string
  pdfRoot: string
  ocrVersion: string
  coreVersion: string
  pdfVersion: string
  ocrFiles: string[]
  pandocPath: string
  pandocVersion: string
}

declare module '#pandoc-runtime' {
  export function initializePandoc(): Promise<void>
  export function convertPandoc(operation: string, data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>>
}
