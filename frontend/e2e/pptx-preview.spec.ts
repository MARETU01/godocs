import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('renders centered Chinese text with the bundled PPTX preview',async({page,request,browserName,baseURL})=>{
  test.skip(Boolean(process.env.GODOCS_E2E_BASE_URL),'uses the bundled preview runtime')
  test.setTimeout(130_000)
  const origin = new URL(baseURL!).origin
  const external: string[] = []
  let revisionDownloads = 0
  await page.route('**/*',route=>{
    const url = new URL(route.request().url())
    if (/^\/api\/v1\/documents\/[^/]+\/versions\/[^/]+\/download$/.test(url.pathname)) revisionDownloads++
    if (url.origin===origin) return route.continue()
    external.push(url.origin)
    return route.abort()
  })
  await page.addInitScript(()=>{
    Object.defineProperty(window,'pptxPreviewPDF',{value:new Promise<number[]>(resolve=>{
      window.addEventListener('message',event=>{
        if (event.origin===location.origin && event.data?.type==='libreoffice:done' && event.data.result instanceof Uint8Array) {
          resolve(Array.from(event.data.result))
        }
      })
    })})
  })
  await page.goto('/')
  test.skip(!await page.evaluate(()=>typeof Reflect.get(WebAssembly,'Suspending')==='function' &&
    typeof Reflect.get(WebAssembly,'promising')==='function' && typeof Atomics.waitAsync==='function'),'requires browser WASM integration')
  const uploaded = await request.post('/api/v1/uploads?name=Chinese-slide-'+browserName+'.pptx',{
    data:await readFile(new URL('../../testdata/slides-cjk.pptx',import.meta.url)),
    headers:{'Content-Type':'application/octet-stream'},
  })
  expect(uploaded.status()).toBe(201)
  const {id} = await uploaded.json() as {id:string}
  await page.goto('/editor/'+id)
  await expect(page.locator('.textLayer').first()).toContainText('项目进度',{timeout:100_000})
  await expect(page.locator('.textLayer').first()).toContainText('交付计划')

  const bytes = await page.evaluate(() => Reflect.get(window,'pptxPreviewPDF') as Promise<number[]>)
  const {getDocument} = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const loading = getDocument({data:Uint8Array.from(bytes),useSystemFonts:false})
  try {
    const pdf = await loading.promise
    expect(pdf.numPages).toBe(1)
    const slide = await pdf.getPage(1)
    const center = slide.getViewport({scale:1}).width/2
    const {items} = await slide.getTextContent()
    const text = items.filter(item=>'str' in item).filter(item=>item.str.trim())
    const baselines = ['项目进度','交付计划'].map(label=>{
      const chinese = text.find(item=>item.str===label)
      expect(chinese?.width).toBeCloseTo(96,0)
      const baseline = Number(chinese?.transform[5])
      const line = text.filter(item=>Math.abs(Number(item.transform[5])-baseline)<1)
      expect(line.map(item=>item.str).join('')).toBe('Q4'+label+'2026')
      const left = Math.min(...line.map(item=>Number(item.transform[4])))
      const right = Math.max(...line.map(item=>Number(item.transform[4])+item.width))
      expect(Math.abs((left+right)/2-center)).toBeLessThan(2)
      return baseline
    })
    expect(Number(baselines[0])-Number(baselines[1])).toBeCloseTo(144,0)
  } finally {
    await loading.destroy()
  }
  await page.getByRole('link',{name:'Documents',exact:true}).first().click()
  await page.getByRole('link',{name:'Chinese-slide-'+browserName+'.pptx',exact:true}).click()
  await expect(page.locator('.textLayer').first()).toContainText('项目进度')
  expect(revisionDownloads).toBe(1)
  expect(external).toEqual([])
})
