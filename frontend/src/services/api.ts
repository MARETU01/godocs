import axios from 'axios'

export interface Version { id: string; size: number; sha256: string; created: string; source: string }
export interface Document { id: string; name: string; folder?: string; format?: string; created: string; updated: string; opened?: string; version: Version }
export interface Format { extension: string; mime: string; category: string; preview?: string; edit?: string; create?: boolean; upload: boolean; saveOriginal: boolean }
export interface Operation {
  id: string; inputs: string[]; output: string; engine: string; available: boolean;
  multiple?: boolean; batch?: boolean; parameters?: string[]; limitation?: string
  providers: Provider[]
}
export type ExecutionTarget = 'native-go' | 'browser-js' | 'browser-wasm' | 'server-wasm' | 'external-cli'
export interface Provider {
  id: string; engine: string; executionTarget: ExecutionTarget; available: boolean; builtin: boolean;
  experimental?: boolean; unavailableReason?: string; version?: string; inputs?: string[];
  parameters?: string[]; limitation?: string
}
export interface Capabilities {
  formats: Format[]; operations: Operation[]; ocrLanguages: string[]; editorProvider?: Provider;
  uploadBytes: number; maxTextBytes: number;
  runtime: {port:number; logLevel:string; workers:number; queueSize:number; taskTimeoutSeconds:number; keepVersions:number; authentication:boolean};
}
export type PDFWordMode = 'layout' | 'image' | 'text'
export interface TaskRequest { operation: string; documents: string[]; providerId?: string; pages?: string; rotation?: number; dpi?: number; language?: string; filename?: string; text?: string; password?: string; pdfWordMode?: PDFWordMode }
export interface Task {
  id: string; operation: string; status: string; stage: string; error?: string; name?: string; expires?: string;
  created: string; updated: string; size?: number; inputs: { document: string; version: string; format: string; name: string }[];
  needsPassword?: boolean;
}
export interface Page<T> { items: T[]; total: number }
export interface Auth { required: boolean; authenticated: boolean }

export const base = '/api/v1'
export const http = axios.create({ baseURL: base })
export const documentURL = (id: string, endpoint = 'download') => base + '/documents/' + id + '/' + endpoint
export const resultURL = (id: string) => base + '/tasks/' + id + '/result'
export const etag = (version: string) => ({ 'If-Match': '"' + version + '"' })
export async function readDocumentText(id: string, signal: AbortSignal, preserveBOM: boolean) {
  const {data,headers} = await http.get<ArrayBuffer>('/documents/'+id+'/content',{responseType:'arraybuffer',signal})
  return {version:String(headers.etag ?? '').replaceAll('"',''), text:new TextDecoder('utf-8',{ignoreBOM:preserveBOM}).decode(data)}
}
export const saveDocumentText = async (id: string, version: string, text: string) =>
  (await http.put<Document>('/documents/'+id+'/content',text,{headers:{...etag(version),'Content-Type':'text/plain'}})).data
export const saveOffice = async (id:string, version:string, mime:string, bytes:ArrayBuffer, signal:AbortSignal) =>
  (await http.put<Document>('/documents/'+id+'/office',bytes,{headers:{...etag(version),'Content-Type':mime},signal,timeout:90000})).data
export const active = (task: Task) => task.status === 'queued' || task.status === 'running'

export function errorCode(error: unknown) {
  if (axios.isAxiosError<{code?: string}>(error)) return error.response?.data?.code ?? (error.response ? 'internal' : 'network')
  return 'internal'
}

export async function documents(params: Record<string, unknown> = {}, signal?: AbortSignal) {
  return (await http.get<Page<Document>>('/documents', { params, signal })).data
}

export const createDocument = async (name:string, folder:string, kind:'file'|'folder') =>
  (await http.post<Document>('/documents',{name,folder,kind})).data
export const updateDocumentLocation = async (id:string, name:string, folder:string) =>
  (await http.patch<Document>('/documents/'+id,{name,folder})).data
export const copyDocument = async (id:string, name:string, folder:string) =>
  (await http.post<Document>('/documents/'+id+'/copy',{name,folder})).data
export const deleteDocument = async (id:string, recursive=false) => {
  await http.delete('/documents/'+id,{params:recursive ? {recursive:true} : undefined})
}

export async function revisionBytes(input: { document: string; version: string; size: number }, signal: AbortSignal) {
  const path = '/documents/' + encodeURIComponent(input.document) + '/versions/' + encodeURIComponent(input.version) + '/download'
  async function transfer<T>(result: Promise<T>) {
    try { return await result }
    catch {
      signal.throwIfAborted()
      throw new Error('interrupted')
    }
  }
  const response = await transfer(fetch(base + path, { signal, credentials: 'same-origin', redirect: 'error', cache: 'no-store' }))
  if (!response.ok || response.headers.get('etag') !== '"' + input.version + '"' || !response.body) {
    await response.body?.cancel()
    throw new Error('revisionUnavailable')
  }
  const data = new Uint8Array(input.size)
  const reader = response.body.getReader()
  let offset = 0
  try {
    for (;;) {
      const part = await transfer(reader.read())
      if (part.done) break
      if (part.value.byteLength > data.byteLength - offset) throw new Error('limit')
      data.set(part.value, offset)
      offset += part.value.byteLength
    }
    if (offset !== input.size) throw new Error('revisionUnavailable')
    return data
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

export async function ensureUploadFolder(path:string,signal:AbortSignal) {
  const parts=path.split('/')
  const name=parts.pop()
  await http.post('/documents',{name,folder:parts.join('/'),kind:'folder',parents:true},{signal})
}

export async function uploadFile(file: File, folder: string, signal: AbortSignal, progress: (loaded: number) => void, parents=false) {
  return (await http.post<Document>('/uploads', file, {
    params: { name:file.name,folder,parents },
    headers: { 'Content-Type': 'application/octet-stream' },
    signal, onUploadProgress: ({ loaded }) => progress(loaded),
  })).data
}

export const bytes = (amount: number) => {
  const units = ['B', 'KiB', 'MiB', 'GiB']
  const scale = amount ? Math.max(0, Math.min(units.length - 1, Math.floor(Math.log(amount) / Math.log(1024)))) : 0
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(amount / 1024 ** scale) + ' ' + units[scale]
}
