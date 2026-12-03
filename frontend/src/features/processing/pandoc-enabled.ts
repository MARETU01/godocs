import { parse } from 'parse5'
import type { DefaultTreeAdapterTypes } from 'parse5'
// @ts-expect-error The pinned upstream browser WASI adapter is shipped as JavaScript.
import { createPandocInstance } from '../../../node_modules/pandoc-wasm/src/core.js'
import { textBytes, zipEntries } from './files'
import { MAX_OUTPUT, MAX_TEXT } from './limits'

type Pandoc = { convert(options: Record<string, unknown>, stdin: null, files: Record<string, Blob>): Promise<{
  files: Record<string, Blob | string>
}> }
let runtime: Promise<Pandoc> | undefined

const pairs: Record<string, [string, string, string]> = {
  'md-docx': ['markdown','docx','docx'],
  'docx-md': ['docx','markdown','md'],
  'md-epub': ['markdown','epub3','epub'],
  'epub-md': ['epub','markdown','md'],
  'docx-html': ['docx','html5','html'],
  'html-docx': ['html','docx','docx'],
}

const tags = new Set('html head body title p div span h1 h2 h3 h4 h5 h6 ul ol li dl dt dd pre code blockquote table thead tbody tfoot caption tr th td strong em b i s del u sub sup br hr a'.split(' '))
const discard = new Set('script style iframe object svg math template noscript link form'.split(' '))

function safeHTML(source: string) {
  const out = ['<!doctype html>']
  let length = out[0]!.length
  const write = (piece: string) => {
    length += piece.length
    if (length > MAX_TEXT) throw new Error('limit')
    out.push(piece)
  }
  function visit(node: DefaultTreeAdapterTypes.Node, depth: number) {
    if (depth > 128) throw new Error('limit')
    if (node.nodeName === '#text' && 'value' in node) {
      write(node.value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'))
      return
    }
    const name = 'tagName' in node && node.namespaceURI === 'http://www.w3.org/1999/xhtml' ? node.tagName : ''
    if (discard.has(name) || 'namespaceURI' in node && !name) return
    if (tags.has(name)) write('<' + name + '>' + (name === 'head' ? '<meta charset="utf-8">' : ''))
    if ('childNodes' in node) for (const child of node.childNodes) visit(child, depth+1)
    if (tags.has(name) && name !== 'br' && name !== 'hr') write('</' + name + '>')
  }
  visit(parse(source), 0)
  return out.join('')
}

async function initialize() {
  const response = await fetch(__GODOCS_ENGINES__.pandocPath, {redirect:'error'})
  if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'application/wasm') throw new Error('unavailable')
  return await createPandocInstance(await response.arrayBuffer()) as Pandoc
}

export async function initializePandoc() {
  runtime ??= initialize()
  await runtime
}

export async function convertPandoc(operation: string, data: Uint8Array<ArrayBuffer>) {
  const pair = pairs[operation]
  if (!pair) throw new Error('format')
  const [from, to, extension] = pair
  if (from === 'epub' || from === 'docx') {
    const entries = zipEntries(data)
    if (!entries.has(from === 'epub' ? 'META-INF/container.xml' : 'word/document.xml')) throw new Error('format')
  } else {
    if (data.byteLength > MAX_TEXT) throw new Error('limit')
    if (from === 'html') data = textBytes(safeHTML(new TextDecoder('utf-8',{fatal:true}).decode(data)))
  }
  await initializePandoc()
  const pandoc = await runtime!
  const output = 'result.' + extension
  const result = await pandoc.convert({
    from, to, sandbox:true, standalone: extension !== 'md',
    'input-files':['input.' + from], 'output-file': output,
  }, null, {['input.' + from]:new Blob([data])})
  const file = result.files[output]
  if (typeof file === 'string') return textBytes(extension === 'html' ? safeHTML(file) : file)
  if (!(file instanceof Blob)) throw new Error('processing')
  if (file.size > MAX_OUTPUT) throw new Error('limit')
  if (extension === 'html') return textBytes(safeHTML(await file.text()))
  return new Uint8Array(await file.arrayBuffer())
}
