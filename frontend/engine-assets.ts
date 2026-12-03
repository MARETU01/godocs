import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { assets as libreOfficeAssets, assetCache, enginePolicy, release, root as libreOfficeRoot } from './libreoffice-assets.mjs'
import { pandocNotices, pandocNoticeCache } from './pandoc-assets.mjs'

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

export function engineAssets(): Plugin {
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

  const pandocPath = '/assets/pandoc-wasm-' + version('pandoc-wasm') + '.wasm'
  files.set(pandocPath, npm('pandoc-wasm/src/pandoc.wasm'))
  for (const [name] of pandocNotices) {
    files.set(pandocPath.replace(/\.wasm$/, '/') + name, fileURLToPath(new URL(name, pandocNoticeCache)))
  }
  const libreOfficeFrame = libreOfficeRoot + '/engine.html'
  for (const [name] of libreOfficeAssets) {
    const file = name === 'coop.js' ? 'coop-browser.js' : name === 'bin/soffice.js.gz' ? 'bin/soffice-browser.js.gz' : name
    files.set(libreOfficeRoot + '/' + name.replace(/^bin\/(.+)\.gz$/, 'bin/$1'), fileURLToPath(new URL(file, assetCache)))
  }
  for (const file of ['engine.html', 'engine.js']) {
    files.set(libreOfficeRoot + '/' + file, path('./libreoffice/' + file))
  }
  const compressed = (url: string, source: string) => url.startsWith(libreOfficeRoot + '/bin/') && source.endsWith('.gz')

  return {
    name: 'godocs-engine-assets',
    config: () => ({
      define: {
        __GODOCS_ENGINES__: JSON.stringify({
          ocrRoot, pdfRoot, ocrVersion, coreVersion, pdfVersion, pandocPath,
          pandocVersion: readFileSync(npm('pandoc-wasm/pandoc-version.txt'), 'utf8').trim(),
          libreOfficeFrame, libreOfficeVersion: release,
          libreOfficeFiles: [...files.keys()].filter(url => url.startsWith(libreOfficeRoot + '/bin/') ||
            url === libreOfficeRoot + '/coop.js' || url === libreOfficeRoot + '/engine.js'),
          ocrFiles: [...files.keys()].filter(url => url.startsWith(ocrRoot + '/')),
        }),
      },
    }),
    buildStart() {
      for (const [url, source] of files) {
        this.emitFile({ type: 'asset', fileName: url.slice(1) + (compressed(url, source) ? '.gz' : ''), source: readFileSync(source) })
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? ''
        const resource = files.get(url)
        if (!resource || req.method !== 'GET' && req.method !== 'HEAD') return next()
        const type = url.endsWith('.wasm') ? 'application/wasm' :
          url.endsWith('.js') ? 'text/javascript; charset=utf-8' :
          url.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream'
        if (url === libreOfficeFrame) {
          res.setHeader('Content-Security-Policy', enginePolicy)
          res.setHeader('X-Frame-Options', 'SAMEORIGIN')
        }
        res.setHeader('Content-Type', type)
        res.setHeader('Content-Length', statSync(resource).size)
        if (compressed(url, resource)) res.setHeader('Content-Encoding', 'gzip')
        if (req.method === 'HEAD') res.end()
        else createReadStream(resource).pipe(res)
      })
    },
  }
}
