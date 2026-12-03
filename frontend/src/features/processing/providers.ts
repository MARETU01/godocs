import type { Capabilities, ExecutionTarget, Operation, Provider } from '../../services/api'

export type Strategy = 'builtin' | 'server' | 'fidelity'
export const strategies: Strategy[] = ['builtin','server','fidelity']
export const browserTarget = (target: ExecutionTarget) => target === 'browser-js' || target === 'browser-wasm'

type State = 'ready' | 'browserCheck' | 'browserIncompatible' | 'resourcesMissing' | 'experimentalDisabled'
type ResourceStates = Record<string, State>
const versions: Record<string, string> = {
  'tesseract-wasm': __GODOCS_ENGINES__.ocrVersion + ' / ' + __GODOCS_ENGINES__.coreVersion,
  'pdfjs': __GODOCS_ENGINES__.pdfVersion,
  'pdfjs-ocr': __GODOCS_ENGINES__.pdfVersion + ' / ' + __GODOCS_ENGINES__.ocrVersion,
  'pandoc-wasm': __GODOCS_ENGINES__.pandocVersion,
}
const initial: ResourceStates = {
  'text-docx':'ready', 'pdfjs':'browserCheck','pdfjs-ocr':'browserCheck','tesseract-wasm':'browserCheck',
  'pandoc-wasm':__GODOCS_ENGINES__.pandocPath ? 'browserCheck' : 'experimentalDisabled',
}

async function resource(url: string, signal: AbortSignal) {
  const response = await fetch(url, {method:'HEAD', credentials:'same-origin', redirect:'error', signal})
  return response.ok && Number(response.headers.get('content-length')) > 0 &&
    (!url.endsWith('.wasm') || response.headers.get('content-type') === 'application/wasm')
}

export async function detectProviders(signal: AbortSignal): Promise<ResourceStates> {
  const state = {...initial}
  const canWorker = typeof Worker === 'function'
  const canWasm = canWorker && typeof WebAssembly !== 'undefined' &&
    WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0))
  const canCanvas = Boolean(document.createElement('canvas').getContext('2d'))
  const probe = async (urls: string[]): Promise<State> => {
    if (!canWasm) return 'browserIncompatible'
    try {
      return (await Promise.all(urls.map(path=>resource(path,signal)))).every(Boolean) ? 'ready' : 'resourcesMissing'
    } catch { return 'resourcesMissing' }
  }
  const [ocr,pandoc,pdf] = await Promise.all([
    probe(__GODOCS_ENGINES__.ocrFiles),
    __GODOCS_ENGINES__.pandocPath ? probe([__GODOCS_ENGINES__.pandocPath]) : Promise.resolve('experimentalDisabled' as const),
    probe([__GODOCS_ENGINES__.pdfRoot+'/wasm/openjpeg.wasm']),
  ])
  state.pdfjs = canCanvas ? pdf : 'browserIncompatible'
  state['tesseract-wasm'] = ocr === 'ready' && !canCanvas ? 'browserIncompatible' : ocr
  state['pdfjs-ocr'] = state.pdfjs === 'ready' ? ocr : state.pdfjs
  state['pandoc-wasm'] = pandoc
  return state
}

export function mergeProviders(caps: Capabilities, detected: ResourceStates | undefined): Capabilities {
  return {...caps, operations:caps.operations.map(op => ({
    ...op, providers:op.providers.map(provider => {
      if (!browserTarget(provider.executionTarget)) return provider
      const status = (detected ?? initial)[provider.id] ?? 'browserIncompatible'
      return {
        ...provider, available:status === 'ready', unavailableReason:status === 'ready' ? undefined : status,
        version:versions[provider.id] || undefined,
      }
    }),
  }))}
}

export function defaultProvider(operation: Operation, strategy: Strategy): Provider | undefined {
  const providers = operation.providers
  const available = providers.filter(item=>item.available)
  if (strategy === 'server') return providers.find(item=>!browserTarget(item.executionTarget) && item.available) ??
    providers.find(item=>!browserTarget(item.executionTarget))
  if (strategy === 'fidelity') return available.find(item=>item.executionTarget === 'external-cli') ??
    available.find(item=>item.builtin) ?? available[0] ?? providers[0]
  return available.find(item=>item.builtin && !item.experimental) ?? available[0] ?? providers[0]
}
