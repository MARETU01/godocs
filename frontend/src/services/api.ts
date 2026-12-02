import axios from 'axios'

export interface Version { id: string; size: number; sha256: string; created: string; source: string }
export interface Document { id: string; name: string; folder?: string; format?: string; created: string; updated: string; opened?: string; version: Version }
export interface Format { extension: string; mime: string; category: string; preview?: string; edit?: string; create?: boolean }
export interface Operation {
  id: string; inputs: string[]; output: string; engine: string; available: boolean;
  multiple?: boolean; batch?: boolean; parameters?: string[]; limitation?: string
}
export interface Capabilities { formats: Format[]; operations: Operation[]; ocrLanguages: string[]; office: boolean; uploadBytes: number; maxTextBytes: number }
export interface TaskRequest { operation: string; documents: string[]; pages?: string; rotation?: number; dpi?: number; language?: string; filename?: string; text?: string; password?: string }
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
export const active = (task: Task) => task.status === 'queued' || task.status === 'running'

export function errorCode(error: unknown) {
  if (axios.isAxiosError<{code?: string}>(error)) return error.response?.data?.code ?? (error.response ? 'internal' : 'network')
  return 'internal'
}

export async function documents(params: Record<string, unknown> = {}, signal?: AbortSignal) {
  return (await http.get<Page<Document>>('/documents', { params, signal })).data
}

export async function uploadFile(file: File, folder: string, signal: AbortSignal, progress: (loaded: number) => void) {
  const parts = file.webkitRelativePath.split('/').slice(0, -1)
  return (await http.post<Document>('/uploads', file, {
    params: { name: file.name, folder: [folder, ...parts].filter(Boolean).join('/'), parents: parts.length > 0 },
    headers: { 'Content-Type': 'application/octet-stream' },
    signal, onUploadProgress: ({ loaded }) => progress(loaded),
  })).data
}

export const bytes = (amount: number) => {
  const units = ['B', 'KiB', 'MiB', 'GiB']
  const scale = amount ? Math.max(0, Math.min(units.length - 1, Math.floor(Math.log(amount) / Math.log(1024)))) : 0
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(amount / 1024 ** scale) + ' ' + units[scale]
}
