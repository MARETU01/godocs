import { strToU8, zipSync } from 'fflate'
import { MAX_OUTPUT, MAX_TEXT } from './limits'

const encoder = new TextEncoder()
export function textBytes(value: string) {
  const data = encoder.encode(value)
  if (data.byteLength > MAX_TEXT) throw new Error('limit')
  return data
}

export function checkOutput(data: Uint8Array<ArrayBuffer>, name: string) {
  if (data.byteLength > MAX_OUTPUT) throw new Error('limit')
  if (!data.byteLength) throw new Error('noText')
  if (/\.(zip|epub|docx)$/i.test(name)) {
    const entries = zipEntries(data)
    if (name.endsWith('.docx') && !entries.has('word/document.xml') ||
        name.endsWith('.epub') && !entries.has('META-INF/container.xml')) throw new Error('processing')
  }
  return data
}

// Inspect the central directory before unpacking, rejecting ZIP64, encryption and unsafe names.
export function zipEntries(data: Uint8Array) {
  if (data.byteLength < 22) throw new Error('format')
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  let eocd = data.byteLength - 22
  const earliest = Math.max(0, eocd - 65535)
  while (eocd >= earliest && (view.getUint32(eocd, true) !== 0x06054b50 ||
    eocd + 22 + view.getUint16(eocd + 20, true) !== data.byteLength)) eocd--
  if (eocd < earliest || view.getUint16(eocd + 4, true) || view.getUint16(eocd + 6, true)) throw new Error('format')
  const count = view.getUint16(eocd + 10, true)
  let offset = view.getUint32(eocd + 16, true)
  if (count < 1 || count > 2048 || offset + view.getUint32(eocd + 12, true) !== eocd) throw new Error('limit')
  const names = new Set<string>()
  const decode = new TextDecoder('utf-8', { fatal: true })
  let total = 0
  for (let index = 0; index < count; index++) {
    if (offset + 46 > eocd || view.getUint32(offset, true) !== 0x02014b50 || view.getUint16(offset + 8, true) & 1) throw new Error('format')
    const compressed = view.getUint32(offset + 20, true)
    const expanded = view.getUint32(offset + 24, true)
    total += expanded
    if (total > 128 * 1024 * 1024 || expanded > 64 * 1024 * 1024 ||
        expanded > 1024 * Math.max(compressed, 1024)) throw new Error('limit')
    const len = view.getUint16(offset + 28, true)
    const next = offset + 46 + len + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true)
    if (next > eocd) throw new Error('format')
    const name = decode.decode(data.subarray(offset + 46, offset + 46 + len))
    if (!name || /[\\:\u0000-\u001f]/.test(name) || name.startsWith('/') || name.split('/').includes('..') || names.has(name)) throw new Error('format')
    names.add(name)
    offset = next
  }
  if (offset !== eocd) throw new Error('format')
  return names
}

export function archive(parts: Record<string, Uint8Array>) {
  const size = Object.values(parts).reduce((sum, item) => sum + item.byteLength, 0)
  if (size > MAX_OUTPUT - 128 * 1024) throw new Error('limit')
  return checkOutput(zipSync(parts, {level:0}), 'result.zip')
}

export function xml(text: string) {
  return text.replace(/[\u0000-\u0008\u000b-\u001f\ud800-\udfff\ufffe\uffff]/gu, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// Mirror the minimal OOXML package used by internal/format.Word. Page boundaries
// are explicit for PDF extraction, while text and OCR lines stay editable.
export function word(pages: string[]) {
  let length = 0
  const content = pages.map((page,index) => {
    length += page.length
    if (length > MAX_TEXT) throw new Error('limit')
    const paragraphs = page.replaceAll('\r\n','\n').split('\n').map(line =>
      '<w:p><w:r><w:t xml:space="preserve">' + xml(line) + '</w:t></w:r></w:p>',
    ).join('')
    const pageBreak = index ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : ''
    return pageBreak + paragraphs
  }).join('')
  const document = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + content +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>'
  return checkOutput(zipSync({
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': strToU8(document),
  }, {level:1}), 'output.docx')
}
