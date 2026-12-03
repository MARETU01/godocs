import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const configured = process.env.GODOCS_E2E_LIBREOFFICE_URL

test('isolated ZetaOffice PDF conversion study', async ({page, browserName}) => {
  test.skip(!configured, 'Run against an isolated ZetaOffice convertpdf demo')
  test.setTimeout(240000)
  const target = new URL(configured!)
  const official = target.href === 'https://zetaoffice.net/demos/convertpdf/'
  if (!official && !['127.0.0.1','localhost','[::1]'].includes(target.hostname)) throw new Error('Use the official demo or an isolated loopback installation')
  await page.addInitScript(()=>{
    const create = URL.createObjectURL
    window.addEventListener('godocs:reset-study',()=>Reflect.deleteProperty(window,'godocsStudyPDF'))
    URL.createObjectURL = function(blob) {
      if (blob instanceof Blob && blob.type === 'application/pdf') {
        Reflect.set(window,'godocsStudyPDF',blob.arrayBuffer().then(data=>Array.from(new Uint8Array(data))))
      }
      return create.call(URL,blob)
    }
  })
  const assets = new Map<string,number>()
  page.on('response',res=>{
    const url=new URL(res.url())
    if (/soffice\.(wasm|data|js)$/u.test(url.pathname)) assets.set(url.pathname,Number(res.headers()['content-length'] ?? 0))
  })
  const start=Date.now()
  await page.goto(target.href,{waitUntil:'domcontentloaded'})
  expect(await page.evaluate(()=>crossOriginIsolated)).toBeTruthy()
  const chooser=page.locator('#input')
  await expect(chooser).toBeEnabled({timeout:120000})
  console.log(`${browserName} isolated office initialization ms: ${Date.now()-start}; assets: ${JSON.stringify([...assets])}`)
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs')
  for (const [name, text] of [['report.docx','GoDocs report'],['workbook.xlsx','Metric'],['slides.pptx','GoDocs slides']] as const) {
    await page.evaluate(()=>window.dispatchEvent(new Event('godocs:reset-study')))
    const started=Date.now()
    const buffer=await readFile(new URL('../../testdata/'+name,import.meta.url))
    await chooser.setInputFiles({name,mimeType:'application/octet-stream',buffer})
    await page.waitForFunction(()=>Boolean(Reflect.get(window,'godocsStudyPDF')))
    const bytes:number[]=await page.evaluate(()=>Reflect.get(window,'godocsStudyPDF'))
    const loading=getDocument({data:Uint8Array.from(bytes), useSystemFonts:false})
    try {
      const output=await loading.promise
      expect(output.numPages).toBeGreaterThan(0)
      const first=await (await output.getPage(1)).getTextContent()
      const actual=first.items.map(item=>'str' in item ? item.str : '').join(' ')
      expect(actual).toContain(text)
      console.log(`${browserName} ${name} -> PDF, ${output.numPages} pages, ${bytes.length} bytes, ${Date.now()-started} ms`)
    } finally {await loading.destroy()}
    await expect(chooser).toBeEnabled()
  }
})
