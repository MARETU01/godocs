import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { assets as libreOfficeAssets, assetCache, enginePolicy, release, root as libreOfficeRoot } from './libreoffice-assets.mjs'
import { pandocNotices, pandocNoticeCache } from './pandoc-assets.mjs'
import { cjkFontName, editorAssets, editorCache, editorFonts, editorNotices, editorPolicy, editorRoot, editorVersion } from './office-editor-assets.mjs'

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
  for (const [name] of editorAssets) {
    const file = name === 'soffice.js' ? 'soffice-browser.js' : name
    files.set(editorRoot + '/' + name.replace(/\.br$/, ''), fileURLToPath(new URL(file, editorCache)))
  }
  for (const [name] of editorFonts) {
    const file = name.endsWith('.otf') ? name + '.br' : name
    files.set(editorRoot + '/' + name, fileURLToPath(new URL(file, editorCache)))
  }
  for (const [name] of editorNotices) {
    files.set(editorRoot + '/' + name, fileURLToPath(new URL(name, editorCache)))
  }
  for (const name of ['index.html','editor.css','editor.js','office-thread.js','runtime-notice.txt']) {
    files.set(editorRoot + '/' + name,path('./office-editor/' + name))
  }
  files.set(editorRoot + '/zeta.js',npm('zetajs/source/zeta.js'))
  files.set(editorRoot + '/zetajs-LICENSE.txt',npm('zetajs/LICENSE'))
  const officeEditorFrame = editorRoot + '/index.html'
  const officeCjkFont = editorRoot + '/' + cjkFontName
  const encoding = (url: string, source: string) => {
    if (url.startsWith(libreOfficeRoot + '/bin/') && source.endsWith('.gz')) return 'gzip'
    if (url.startsWith(editorRoot + '/') && source.endsWith('.br')) return 'br'
    return ''
  }

  return {
    name: 'godocs-engine-assets',
    config: () => ({
      define: {
        __GODOCS_ENGINES__: JSON.stringify({
          ocrRoot, pdfRoot, ocrVersion, coreVersion, pdfVersion, pandocPath,
          pandocVersion: readFileSync(npm('pandoc-wasm/pandoc-version.txt'), 'utf8').trim(),
          libreOfficeFrame, libreOfficeVersion: release, officeEditorFrame, editorVersion, officeCjkFont,
          libreOfficeFiles: [...files.keys()].filter(url => url.startsWith(libreOfficeRoot + '/bin/') ||
            url === libreOfficeRoot + '/coop.js' || url === libreOfficeRoot + '/engine.js'),
          ocrFiles: [...files.keys()].filter(url => url.startsWith(ocrRoot + '/')),
        }),
      },
    }),
    buildStart() {
      for (const [url, source] of files) {
        const encoded = encoding(url, source)
        this.emitFile({ type: 'asset', fileName: url.slice(1) + (encoded === 'gzip' ? '.gz' : encoded === 'br' ? '.br' : ''), source: readFileSync(source) })
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? ''
        if (req.headers.accept?.includes('text/html') && !url.startsWith('/api/') ||
            url.startsWith(editorRoot + '/') || url === libreOfficeFrame) {
          res.setHeader('Cross-Origin-Opener-Policy','same-origin')
          res.setHeader('Cross-Origin-Embedder-Policy','require-corp')
          res.setHeader('Cross-Origin-Resource-Policy','same-origin')
        }
        const resource = files.get(url)
        if (!resource || req.method !== 'GET' && req.method !== 'HEAD') return next()
        if (url.endsWith('.js')) res.setHeader('Cross-Origin-Embedder-Policy','require-corp')
        const type = url.endsWith('.wasm') ? 'application/wasm' :
          url.endsWith('.js') ? 'text/javascript; charset=utf-8' :
          url.endsWith('.html') ? 'text/html; charset=utf-8' :
          url.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/octet-stream'
        if (url === libreOfficeFrame) {
          res.setHeader('Content-Security-Policy', enginePolicy)
          res.setHeader('X-Frame-Options', 'SAMEORIGIN')
        }
        if (url === officeEditorFrame) {
          res.setHeader('Content-Security-Policy',editorPolicy)
          res.setHeader('X-Frame-Options','SAMEORIGIN')
        }
        res.setHeader('Content-Type', type)
        res.setHeader('Content-Length', statSync(resource).size)
        const encoded = encoding(url, resource)
        if (encoded) res.setHeader('Content-Encoding', encoded)
        if (req.method === 'HEAD') res.end()
        else createReadStream(resource).pipe(res)
      })
    },
  }
}
