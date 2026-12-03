import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
const npm = (relative: string) => path('./node_modules/' + relative)
const version = (name: string): string => JSON.parse(readFileSync(npm(name + '/package.json'), 'utf8')).version

export function quietPandoc(): Plugin {
  return {
    name: 'godocs-pandoc-diagnostics',
    transform(code, id) {
      if (id.replaceAll('\\','/').endsWith('/pandoc-wasm/src/core.js')) {
        return 'const console = {log() {}, warn() {}};\n' + code
      }
    },
  }
}

export function engineAssets(pandoc: boolean): Plugin {
  const ocrVersion = version('tesseract.js')
  const coreVersion = version('tesseract.js-core')
  const pdfVersion = version('pdfjs-dist')
  const ocrRoot = '/assets/ocr-' + [ocrVersion, coreVersion, version('@tesseract.js-data/eng'), version('@tesseract.js-data/chi_sim')].join('-')
  const pdfRoot = '/assets/pdfjs-' + pdfVersion
  const files = new Map<string, string>()
  const core = ['lstm', 'simd-lstm', 'relaxedsimd-lstm'].map(name => 'tesseract-core-' + name + '.wasm.js')
  files.set(ocrRoot + '/worker.min.js', npm('tesseract.js/dist/worker.min.js'))
  for (const name of core) files.set(ocrRoot + '/' + name, npm('tesseract.js-core/' + name))
  for (const language of ['eng', 'chi_sim']) {
    const model = language + '.traineddata.gz'
    files.set(ocrRoot + '/' + model, npm('@tesseract.js-data/' + language + '/4.0.0_best_int/' + model))
  }
  for (const directory of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
    const source = npm('pdfjs-dist/' + directory)
    for (const entry of readdirSync(source, { withFileTypes: true })) {
      if (entry.isFile() && !entry.name.endsWith('.map') && !entry.name.startsWith('quickjs-')) {
        files.set(pdfRoot + '/' + directory + '/' + entry.name, npm('pdfjs-dist/' + directory + '/' + entry.name))
      }
    }
  }

  const pandocPath = pandoc ? '/assets/pandoc-wasm-' + version('pandoc-wasm') + '.wasm' : ''
  if (pandoc) files.set(pandocPath, npm('pandoc-wasm/src/pandoc.wasm'))

  return {
    name: 'godocs-engine-assets',
    config: () => ({
      define: {
        __GODOCS_ENGINES__: JSON.stringify({
          ocrRoot, pdfRoot, ocrVersion, coreVersion, pdfVersion, pandocPath,
          pandocVersion: pandoc ? readFileSync(npm('pandoc-wasm/pandoc-version.txt'), 'utf8').trim() : '',
          ocrFiles: [...files.keys()].filter(url => url.startsWith(ocrRoot + '/')),
        }),
      },
      resolve: { alias: { '#pandoc-runtime': path('./src/features/processing/pandoc-' + (pandoc ? 'enabled' : 'disabled') + '.ts') } },
    }),
    buildStart() {
      for (const [url, source] of files) this.emitFile({ type: 'asset', fileName: url.slice(1), source: readFileSync(source) })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const resource = files.get(req.url?.split('?')[0] ?? '')
        if (!resource || req.method !== 'GET' && req.method !== 'HEAD') return next()
        const type = resource.endsWith('.wasm') ? 'application/wasm' : resource.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'application/octet-stream'
        res.setHeader('Content-Type', type)
        res.setHeader('Content-Length', statSync(resource).size)
        if (req.method === 'HEAD') res.end()
        else createReadStream(resource).pipe(res)
      })
    },
  }
}
