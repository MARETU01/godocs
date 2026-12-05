import { expect, test } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'
import { root as libreOfficeRoot } from '../libreoffice-assets.mjs'

async function upload(request: APIRequestContext, name: string, data: Buffer | string) {
  const result = await request.post('/api/v1/uploads?name='+encodeURIComponent(name), {
    data,headers:{'Content-Type':'application/octet-stream'},
  })
  expect(result.status(), await result.text()).toBe(201)
  return await result.json() as {id:string; version:{id:string}}
}

async function fixture(name: string) {
  return readFile(new URL('../../testdata/'+name,import.meta.url))
}

async function localTask(page: Page, operation: string, documentId: string, options?: {language?:string; dpi?:string; pages?:string; wordMode?:string}) {
  await page.goto('/convert?op='+operation+'&document='+documentId)
  const start = page.getByRole('button',{name:'Start task'})
  await expect(start).toBeEnabled({timeout:15000})
  await expect(page.getByText('Runs on this device.',{exact:false})).toBeVisible()
  if (options?.language) await page.getByLabel('OCR language').selectOption(options.language)
  if (options?.pages) await page.getByLabel('Page selection',{exact:true}).fill(options.pages)
  if (options?.wordMode) await page.getByLabel('Conversion mode').selectOption(options.wordMode)
  if (options?.dpi) await page.getByLabel('Resolution (DPI)',{exact:true}).fill(options.dpi)
  await page.evaluate(()=>{
    const watched:Record<string,number> = { start:performance.now() }
    Reflect.set(window,'godocsStudyTimings',watched)
    const observer=new MutationObserver(()=>{
      const row=document.querySelector('.task-row.highlighted')
      if (!row) return
      const state=row.querySelector('.task-state')?.textContent ?? ''
      if (state.includes('Initializing local engine')) watched.init ??= performance.now()
      if (state.includes('Recognizing text') || state.includes('Converting on this device')) watched.compute ??= performance.now()
      if (row.querySelector('a[download]')) {
        watched.finish=performance.now()
        const memory=Reflect.get(performance,'memory') as {usedJSHeapSize:number} | undefined
        if (memory) watched.mainJSHeap=memory.usedJSHeapSize
        observer.disconnect()
      }
    })
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true})
  })
  await start.click()
  const row = page.locator('.task-row.highlighted')
  await expect(row.locator('strong')).toContainText('On this device')
  return row
}

async function phaseTimings(page: Page) {
  const marks=await page.evaluate(()=>Reflect.get(window,'godocsStudyTimings')) as Record<string,number>
  const elapsed=(from:string,to:string) => marks[from]!==undefined && marks[to]!==undefined ? Math.round(marks[to]-marks[from]) : undefined
  return {initializationMs:elapsed('init','compute'),computeMs:elapsed('compute','finish'),mainJSHeapBytes:marks.mainJSHeap}
}

async function download(page: Page) {
  const row=page.locator('.task-row.highlighted')
  const link=row.getByRole('link',{name:/Download/})
  await expect(link).toBeVisible({timeout:60000})
  const pending=page.waitForEvent('download')
  await link.click()
  const item=await pending
  return readFile((await item.path())!)
}

function searchable() {
  const content='BT /F1 18 Tf 54 144 Td (Selectable PDF text) Tj ET\n'
  const body=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 288 216] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 288] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+content.length+' >>\nstream\n'+content+'endstream',
  ]
  let pdf='%PDF-1.4\n'
  const offsets=body.map((value,i)=>{
    const offset=pdf.length
    pdf+=(i+1)+' 0 obj\n'+value+'\nendobj\n'
    return offset
  })
  const xref=pdf.length
  pdf+='xref\n0 7\n0000000000 65535 f \n'+offsets.map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')
  return Buffer.from(pdf+'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
}

test('ships LibreOffice by default and exports real Office PDFs without external requests',async({page,request,context,browserName,baseURL})=>{
  test.setTimeout(180000)
  const response = await request.head(libreOfficeRoot+'/bin/soffice.wasm')
  expect(response.ok()).toBeTruthy()
  expect(response.headers()['content-type']).toBe('application/wasm')
  expect(response.headers()['content-encoding']).toBe('gzip')
  const frame = await request.head(libreOfficeRoot+'/engine.html')
  expect(frame.headers()['x-frame-options']).toBe('SAMEORIGIN')
  expect(frame.headers()['cross-origin-embedder-policy']).toBe('require-corp')
  expect(frame.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'")
  expect(frame.headers()['content-security-policy']).not.toContain("'unsafe-eval'")
  const root = await request.head('/')
  expect(root.headers()['x-frame-options']).toBe('DENY')
  expect(root.headers()['cross-origin-embedder-policy']).toBe('require-corp')
  expect(root.headers()['cross-origin-opener-policy']).toBe('same-origin')

  const external: string[] = []
  const origin = new URL(baseURL!).origin
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    external.push(url.origin)
    return route.abort()
  })
  await page.goto('/convert?op=docx-pdf')
  const compatible = await page.evaluate(() => typeof Reflect.get(WebAssembly,'Suspending') === 'function' &&
    typeof Reflect.get(WebAssembly,'promising') === 'function' && typeof Atomics.waitAsync === 'function')
  if (!compatible) {
    await expect(page.getByText('Browser incompatible',{exact:false}).first()).toBeAttached()
    return
  }

  const fixtures = [
    { file:'report.docx', operation:'docx-pdf', pages:1, text:'GoDocs report' },
    { file:'workbook.xlsx', operation:'xlsx-pdf', pages:2, text:'Metric' },
    { file:'slides.pptx', operation:'pptx-pdf', pages:2, text:'Second page' },
  ]
  for (const {file, operation, pages, text} of fixtures) {
    const input = await upload(request, browserName+'-'+file, await fixture(file))
    await localTask(page,operation,input.id)
    const pdf = await download(page)
    const contents = pdf.toString('latin1')
    expect(contents.startsWith('%PDF-')).toBeTruthy()
    expect(contents.match(/\/Type\s*\/Page\b/g)).toHaveLength(pages)
    const exported = await upload(request, browserName+'-'+operation+'.pdf', pdf)
    await localTask(page,'pdf-txt',exported.id)
    expect((await download(page)).toString()).toContain(text)
    expect(page.frames().filter(frame => frame.url().includes(libreOfficeRoot))).toHaveLength(0)
  }
  expect(external).toEqual([])
})

test('starts LibreOffice only on demand, cancels initialization, and reports unsupported browsers',async({page,request,browserName})=>{
  const input = await upload(request, 'Cancelled-'+browserName+'.docx', await fixture('plain.docx'))
  await page.goto('/')
  const compatible = await page.evaluate(() => typeof Reflect.get(WebAssembly,'Suspending') === 'function' &&
    typeof Reflect.get(WebAssembly,'promising') === 'function' && typeof Atomics.waitAsync === 'function')
  if (compatible) {
    let announce!: () => void
    let release!: () => void
    const started = new Promise<void>(resolve => { announce = resolve })
    const blocked = new Promise<void>(resolve => { release = resolve })
    const wasm = '**'+libreOfficeRoot+'/bin/soffice.wasm'
    await page.route(wasm, async route => {
      if (route.request().method() === 'HEAD') return route.continue()
      announce()
      await blocked
      await route.abort().catch(() => {})
    })
    try {
      await page.goto('/convert?op=docx-pdf&document='+input.id)
      const start = page.getByRole('button',{name:'Start task'})
      await expect(start).toBeEnabled()
      expect(page.frames().filter(frame => frame.url().includes(libreOfficeRoot))).toHaveLength(0)
      await start.click()
      const row = page.locator('.task-row.highlighted')
      await expect(row.locator('strong')).toContainText('On this device')
      await started
      expect(page.frames().filter(frame => frame.url().includes(libreOfficeRoot))).toHaveLength(1)
      await row.getByRole('button',{name:'Cancel',exact:true}).click()
      await expect(row.getByText('Cancelled',{exact:true})).toBeVisible()
      expect(page.frames().filter(frame => frame.url().includes(libreOfficeRoot))).toHaveLength(0)
    } finally {
      release()
      await page.unroute(wasm)
    }
  }
  await page.addInitScript(() => Reflect.deleteProperty(WebAssembly, 'Suspending'))
  await page.goto('/convert?op=docx-pdf&document='+input.id)
  await expect(page.getByRole('option',{name:/LibreOffice.*Browser incompatible/})).toBeAttached()
})

test('rasterizes selected real PDF pages at the requested DPI and exports editable text',async({page,request,browserName})=>{
  test.setTimeout(90000)
  const source=await upload(request,'Processing-'+browserName+'.pdf',searchable())
  await localTask(page,'pdf-png',source.id,{pages:'2',dpi:'72'})
  const pages=unzipSync(await download(page))
  expect(Object.keys(pages)).toEqual(['page-0002.png'])
  const png=Buffer.from(pages['page-0002.png']!)
  expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a')
  expect(png.readUInt32BE(16)).toBe(360)
  expect(png.readUInt32BE(20)).toBe(288)

  await localTask(page,'pdf-jpg',source.id,{pages:'1-2',dpi:'72'})
  const jpegs=unzipSync(await download(page))
  expect(Object.keys(jpegs)).toEqual(['page-0001.jpg','page-0002.jpg'])
  for (const jpeg of Object.values(jpegs)) expect(Buffer.from(jpeg.subarray(0,3)).toString('hex')).toBe('ffd8ff')
  await localTask(page,'pdf-docx',source.id)
  const document=strFromU8(unzipSync(await download(page))['word/document.xml']!)
  expect(document.match(/Selectable PDF text/g)).toHaveLength(2)
  expect(document.match(/<w:sectPr>/g)).toHaveLength(2)
  await localTask(page,'pdf-md',source.id)
  expect((await download(page)).toString()).toContain('~~~text\nSelectable PDF text')
})

test('rebuilds an editable PDF layout by default and separates image and text modes',async({page,request,context,browserName,baseURL},info)=>{
  test.setTimeout(150000)
  const external:string[]=[]
  const origin=new URL(baseURL!).origin
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if (url.origin===origin) return route.continue()
    external.push(url.origin)
    return route.abort()
  })
  const source=await upload(request,'Layout-'+browserName+'.pdf',await fixture('pdf-word-layout.pdf'))
  const before=performance.now()
  await localTask(page,'pdf-docx',source.id,{language:'eng+chi_sim'})
  const smart=await download(page)
  const elapsed=Math.round(performance.now()-before)
  const files=unzipSync(smart)
  for (const name of ['document','styles','settings','fontTable']) expect(files['word/'+name+'.xml']).toBeTruthy()
  const word=strFromU8(files['word/document.xml']!)
  const data=await page.evaluate(source=>{
    const doc=new DOMParser().parseFromString(source,'application/xml')
    const tags=(root: Document|Element,name:string)=>Array.from(root.getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main',name))
    return {
      paragraphs:tags(doc,'p').map(p=>({
        text:tags(p,'t').map(node=>node.textContent).join(''),
        align:tags(p,'jc')[0]?.getAttribute('w:val'),
        font:tags(p,'rFonts')[0]?.getAttribute('w:ascii'),
        size:tags(p,'sz')[0]?.getAttribute('w:val'),
        bold:tags(p,'b')[0]?.getAttribute('w:val'),
        style:tags(p,'pStyle')[0]?.getAttribute('w:val'),
        indent:tags(p,'ind')[0]?.getAttribute('w:firstLine'),
      })),
      sections:tags(doc,'pgSz').map(s=>[s.getAttribute('w:w'),s.getAttribute('w:h')]),
      tables:tags(doc,'tbl').map(table=>tags(table,'tr').map(row=>tags(row,'tc').map(cell=>tags(cell,'t').map(t=>t.textContent).join('')))),
    }
  },word)
  const expectedText=[
    'Synthetic Forecast Evaluation','A layout preservation study','Alex Sample','Robin Example','December 2026',
    'Observations and results',
    'Forecasts are evaluated on the held-out sample. The forecasting pipeline compares revised models. These observations are collected before each review.',
    'forecast and before blaming 1,188 2025 under Out-of-Sample',
    'Temperature: 20 ± 2 °C; efficiency 99.5%.','An italic blue observation.','中文测试 with English',
    'Figure 1. Synthetic sample image.','Two-column proceedings','Landscape research note',
    'Keep the original rotation and landscape page geometry.','Digital heading above a scanned region',
    'GoDocs OCR SAMPLE','Editable text recognition','Digital caption stays editable.',
  ]
  const score=characterScore(expectedText,data.paragraphs.map(paragraph=>paragraph.text))
  const docxPath=info.outputPath('smart-layout.docx')
  const metricsPath=info.outputPath('word-layout-metrics.json')
  await writeFile(docxPath,smart)
  await writeFile(metricsPath,JSON.stringify({elapsed,bytes:smart.length,score,...data},null,2))
  await info.attach('smart-layout.docx',{path:docxPath,contentType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
  await info.attach('word-layout-metrics.json',{path:metricsPath,contentType:'application/json'})
  expect(score.edits).toBe(0)
  expect(data.paragraphs.find(p=>p.text==='Synthetic Forecast Evaluation')).toMatchObject({
    align:'center',font:'Times New Roman',size:'32',bold:'1',style:'Heading2',
  })
  expect(data.paragraphs.find(p=>p.text==='Alex Sample')).toMatchObject({align:'center',size:'28'})
  const prose=data.paragraphs.find(p=>p.text.startsWith('Forecasts are evaluated'))
  expect(prose).toMatchObject({align:'both',font:'Times New Roman',size:'24',indent:'360'})
  expect(prose?.text).toContain('These observations are collected before each review.')
  const visible=data.paragraphs.map(p=>p.text).join('\n')
  expect(visible).toContain('forecast and before blaming 1,188 2025 under Out-of-Sample')
  expect(visible).toContain('Temperature: 20 ± 2 °C; efficiency 99.5%.')
  expect(visible).toContain('中文测试')
  expect(visible.match(/Digital heading above a scanned region/g)).toHaveLength(1)
  expect(visible.match(/Editable text recognition/g)).toHaveLength(1)
  expect(visible.indexOf('This line closes the left column.')).toBeLessThan(visible.indexOf('The second column starts after the first.'))
  expect(strFromU8(files['word/footer3.xml']!)).toContain('Page three footer')
  expect(data.tables).toEqual([[['Sample','Observations','Change'],['Baseline','1,188','12.5%'],['Revised','2,025','-3.0%']]])
  expect(word).toContain('w:vertAlign w:val="superscript"')
  expect(word).toContain('w:vertAlign w:val="subscript"')
  expect(word).toContain('w:color w:val=')
  expect(word).toContain('w:cols w:num="2"')
  expect(data.sections).toContainEqual(['11200','7800'])
  expect(Object.keys(files).filter(name=>name.startsWith('word/media/'))).toHaveLength(1)

  await localTask(page,'pdf-docx',source.id,{pages:'1,4',wordMode:'image'})
  const imageFile=unzipSync(await download(page))
  const pictureWord=strFromU8(imageFile['word/document.xml']!)
  expect(Object.keys(imageFile).filter(name=>name.endsWith('.jpg'))).toHaveLength(2)
  expect(pictureWord).not.toContain('<w:t ')
  expect(pictureWord).toContain('w:orient="landscape"')
  await localTask(page,'pdf-docx',source.id,{pages:'2',wordMode:'text'})
  const plain=strFromU8(unzipSync(await download(page))['word/document.xml']!)
  expect(plain).toContain('forecast and before blaming 1,188 2025 under Out-of-Sample')
  expect(plain).not.toContain('<w:drawing>')
  expect(external).toEqual([])
})

function characterScore(reference: string[], actual: string[]) {
  let chars=0,edits=0
  for(const expected of reference) {
    const a=[...expected]
    const available=actual.find(text=>text.startsWith(expected.split(' ').slice(0,2).join(' '))) ?? ''
    const b=[...available]
    chars+=a.length
    let row=Array.from({length:b.length+1},(_,i)=>i)
    for(const [i,letter] of a.entries()){
      const next=[i+1]
      for(const [j,observed] of b.entries()) next.push(Math.min(next[j]!+1,row[j+1]!+1,row[j]!+Number(letter!==observed)))
      row=next
    }
    edits+=row[b.length]!
  }
  return {fragments:reference.length,chars,edits,characterErrorRate:edits/chars}
}

test('renders all PDF Word modes with LibreOffice and compares cover geometry',async({page,request,browserName},info)=>{
  test.setTimeout(180000)
  await page.goto('/')
  test.skip(!await page.evaluate(()=>typeof Reflect.get(WebAssembly,'Suspending')==='function' &&
    typeof Reflect.get(WebAssembly,'promising')==='function'), 'The independent LibreOffice renderer requires JSPI')
  const source=await upload(request,'Visual-'+browserName+'.pdf',await fixture('pdf-word-layout.pdf'))
  const raster = async (id:string) => {
    await localTask(page,'pdf-png',id,{dpi:'72',pages:'1-2'})
    const files=unzipSync(await download(page))
    return Object.values(files).map(bytes=>'data:image/png;base64,'+Buffer.from(bytes).toString('base64'))
  }
  const samples=[{label:'Source PDF',pages:await raster(source.id)}]
  const times: Record<string,number>={}
  for (const mode of ['layout','text','image']) {
    const started=performance.now()
    await localTask(page,'pdf-docx',source.id,{pages:mode==='layout' ? undefined : '1-2',wordMode:mode})
    const word=await download(page)
    times[mode]=Math.round(performance.now()-started)
    const uploaded=await upload(request,'Visual-'+browserName+'-'+mode+'.docx',word)
    await localTask(page,'docx-pdf',uploaded.id)
    const result=await download(page)
    expect(result.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(mode==='layout' ? 5 : 2)
    const pdf=await upload(request,'Visual-'+browserName+'-'+mode+'.pdf',result)
    samples.push({label:mode==='layout'?'Smart layout':mode==='text'?'Plain text':'Preserve appearance',pages:await raster(pdf.id)})
  }
  await page.setViewportSize({width:1520,height:1150})
  await page.setContent('<!doctype html><title>GoDocs PDF to Word comparison</title><body></body>')
  const measured=await page.evaluate(async samples=>{
    document.body.style.cssText='display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;background:#eceff2;padding:16px;font:15px system-ui'
    return Promise.all(samples.map(async ({label,pages})=>{
      const section=document.createElement('section')
      const heading=document.createElement('h2')
      heading.textContent=label
      section.appendChild(heading)
      document.body.appendChild(section)
      const images=pages.map(data=>{
        const img=new Image()
        img.src=data
        img.style.cssText='display:block;width:100%;margin-bottom:12px;outline:1px solid #b3bdc8;background:white'
        section.appendChild(img)
        return img
      })
      return Promise.all(images.map(async img=>{
        await img.decode()
        const canvas=document.createElement('canvas')
        const {naturalWidth:width,naturalHeight:height}=img
        canvas.width=width
        canvas.height=height
        const ctx=canvas.getContext('2d')!
        ctx.drawImage(img,0,0)
        const {data}=ctx.getImageData(0,0,width,height)
        let left=width,top=height,right=0,bottom=0,dark=0
        for(let y=0;y<height;y++) for(let x=0;x<width;x++){
          const i=(y*width+x)*4
          if(data[i]!+data[i+1]!+data[i+2]!<450){
            left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);dark++
          }
        }
        return {width,height,left,top,right,bottom,dark}
      }))
    }))
  },samples)
  const imagePath=info.outputPath('pdf-word-visual.png')
  const metricsPath=info.outputPath('pdf-word-visual-metrics.json')
  await page.screenshot({path:imagePath,fullPage:true})
  await writeFile(metricsPath,JSON.stringify({times,measured},null,2))
  await info.attach('pdf-word-visual.png',{path:imagePath,contentType:'image/png'})
  await info.attach('pdf-word-visual-metrics.json',{path:metricsPath,contentType:'application/json'})
  const [sourceCover,smartCover,plainCover,imageCover]=measured.map(pages=>pages[0]!)
  expect(sourceCover).toBeDefined()
  expect(Math.abs(smartCover!.top-sourceCover!.top)).toBeLessThan(20)
  expect(Math.abs(smartCover!.bottom-sourceCover!.bottom)).toBeLessThan(32)
  expect(Math.abs(plainCover!.top-sourceCover!.top)).toBeGreaterThan(Math.abs(smartCover!.top-sourceCover!.top)+40)
  expect(Math.abs(imageCover!.top-sourceCover!.top)).toBeLessThan(9)
  expect(Math.abs(imageCover!.bottom-sourceCover!.bottom)).toBeLessThan(9)
  expect(Math.abs(imageCover!.width-sourceCover!.width)).toBeLessThan(3)
  expect(Math.abs(imageCover!.height-sourceCover!.height)).toBeLessThan(3)
  const sourceBody=measured[0]![1]!, smartBody=measured[1]![1]!
  expect(Math.abs(smartBody.bottom-sourceBody.bottom)).toBeLessThan(15)
})

test('exports a batch ZIP and serves locked WASM assets under a strict CSP',async({page,request,browserName})=>{
  const manifest=JSON.parse((await readFile(new URL('../node_modules/pdfjs-dist/package.json',import.meta.url))).toString())
  const resource=await request.head('/assets/pdfjs-'+manifest.version+'/wasm/openjpeg.wasm')
  expect(resource.ok()).toBeTruthy()
  expect(resource.headers()['content-type']).toBe('application/wasm')
  expect(resource.headers()['cache-control']).toContain('immutable')
  const root=await request.get('/')
  expect(root.headers()['content-security-policy']).not.toContain("'unsafe-eval'")
  const html=await root.text()
  const entry=html.match(/src="(\/assets\/[^"]+\.js)"/u)?.[1]
  expect(entry).toBeTruthy()
  const script=await request.head(entry!)
  expect(script.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'")
  expect(script.headers()['content-security-policy']).toContain("connect-src 'self'")

  const first=await upload(request,'BatchA-'+browserName+'.txt','First editable item.')
  await upload(request,'BatchB-'+browserName+'.txt','Second editable item.')
  await page.goto('/convert?op=txt-docx&document='+first.id)
  await page.getByRole('checkbox',{name:'BatchB-'+browserName+'.txt'}).check()
  await page.getByRole('button',{name:'Start task'}).click()
  const batch=unzipSync(await download(page))
  expect(Object.keys(batch)).toEqual(['01-BatchA-'+browserName+'.docx','02-BatchB-'+browserName+'.docx'])
  const documents=Object.values(batch).map(file=>strFromU8(unzipSync(file)['word/document.xml']!))
  expect(documents[0]).toContain('First editable item.')
  expect(documents[1]).toContain('Second editable item.')
})

test('recognizes English and Simplified Chinese offline, and OCRs a real scanned PDF',async({page,request,context,browserName,baseURL})=>{
  test.setTimeout(150000)
  const external:string[]=[]
  const origin=new URL(baseURL!).origin
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if (url.origin===origin) return route.continue()
    external.push(url.origin)
    return route.abort()
  })
  const began=Date.now()
  const english=await upload(request,'English-'+browserName+'.png',await fixture('sample.png'))
  await localTask(page,'image-txt',english.id)
  expect((await download(page)).toString()).toContain('Editable text recognition')
  const englishMs=Date.now()-began
  const englishTiming=await phaseTimings(page)
  await expect(page.getByText(/OCR confidence/)).toBeVisible()
  for (const type of ['jpg','webp']) {
    const alternative=await upload(request,'English-'+browserName+'.'+type,await fixture('ocr-sample.'+type))
    await localTask(page,'image-txt',alternative.id)
    expect((await download(page)).toString()).toContain('Editable text recognition')
  }

  const chineseStart=Date.now()
  const chinese=await upload(request,'Chinese-'+browserName+'.png',await fixture('ocr-bilingual.png'))
  await localTask(page,'image-docx',chinese.id,{language:'eng+chi_sim'})
  const word=strFromU8(unzipSync(await download(page))['word/document.xml']!)
  expect(word.replace(/\s+/gu,'')).toContain('文档处理测试')
  expect(word).toContain('OCR SAMPLE')
  const mixedMs=Date.now()-chineseStart

  const pdfStart=Date.now()
  const scanned=await upload(request,'Scanned-'+browserName+'.pdf',await fixture('scanned.pdf'))
  await localTask(page,'pdf-ocr',scanned.id)
  expect((await download(page)).toString()).toContain('Editable text recognition')
  const pdfMs=Date.now()-pdfStart
  const searchableInput=await upload(request,'Mixed-'+browserName+'.pdf',searchable())
  const merge=await request.post('/api/v1/pdf',{data:{operation:'pdf-merge',documents:[searchableInput.id,scanned.id]}})
  expect(merge.status()).toBe(202)
  const task=await merge.json() as {id:string}
  await expect.poll(async()=>((await request.get('/api/v1/tasks/'+task.id)).json()).then(task=>task.status)).toBe('succeeded')
  const mixed=await upload(request,'Merged-'+browserName+'.pdf',await (await request.get('/api/v1/tasks/'+task.id+'/result')).body())
  await localTask(page,'pdf-docx',mixed.id)
  const mergedWord=strFromU8(unzipSync(await download(page))['word/document.xml']!)
  const mergedText=await page.evaluate(source=>{
    const doc=new DOMParser().parseFromString(source,'application/xml')
    const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
    return Array.from(doc.getElementsByTagNameNS(ns,'p'),p=>
      Array.from(p.getElementsByTagNameNS(ns,'t'),run=>run.textContent).join('')).join('\n')
  },mergedWord)
  expect(mergedText).toContain('Selectable PDF text')
  expect(mergedText).toContain('Editable text recognition')
  expect(external).toEqual([])
  console.log(`${browserName} OCR end-to-end ms, including local loading: English ${englishMs}, mixed ${mixedMs}, scanned PDF ${pdfMs}; English phases ${JSON.stringify(englishTiming)}`)
})

test('cancels a real OCR worker while its model request is pending',async({page,request,browserName})=>{
  const source=await upload(request,'Cancelled-'+browserName+'.png',await fixture('sample.png'))
  let start!:()=>void
  const started=new Promise<void>(resolve=>{start=resolve})
  await page.context().route('**/*eng.traineddata.gz',route=>{
    if (route.request().method()==='HEAD') return route.continue()
    start()
  })
  try {
    const row=await localTask(page,'image-txt',source.id)
    await started
    await row.getByRole('button',{name:'Cancel',exact:true}).click()
    await expect(row.getByText('Cancelled',{exact:true})).toBeVisible()
    await expect.poll(()=>page.workers().filter(worker=>new URL(worker.url()).pathname.endsWith('/worker.min.js')).length).toBe(0)
  } finally {await page.context().unroute('**/*eng.traineddata.gz')}
})

test('pins input revisions and keeps browser jobs available across route changes',async({page,request,browserName})=>{
  const source=await upload(request,'Pinned-'+browserName+'.txt','Original document revision')
  const pinned='**/versions/'+source.version.id+'/download'
  let unblock!:()=>void
  const paused=new Promise<void>(resolve=>{unblock=resolve})
  let announce!:()=>void
  const observed=new Promise<void>(resolve=>{announce=resolve})
  await page.route(pinned,async route=>{announce();await paused;await route.continue()})
  await localTask(page,'txt-docx',source.id)
  await observed
  const saved=await request.put('/api/v1/documents/'+source.id+'/content',{headers:{
    'Content-Type':'text/plain','If-Match':'"'+source.version.id+'"',
  },data:'A later revision'})
  expect(saved.ok()).toBeTruthy()
  await page.getByRole('link',{name:'Settings'}).click()
  await expect(page.getByRole('heading',{name:'Settings',exact:true})).toBeVisible()
  unblock()
  await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Task center'}).click()
  const row=page.locator('.task-row').filter({hasText:'Pinned-'+browserName+'.txt'})
  const pending=page.waitForEvent('download')
  await row.getByRole('link',{name:/Download/}).click()
  const word=strFromU8(unzipSync(await readFile((await (await pending).path())!))['word/document.xml']!)
  expect(word).toContain('Original document revision')
  expect(word).not.toContain('A later revision')
})

test('marks local jobs interrupted on reload and does not accept result uploads',async({page,request,browserName},testInfo)=>{
  const source=await upload(request,`Interrupted-${browserName}-${testInfo.repeatEachIndex}-${testInfo.retry}.txt`,'Interruption fixture')
  let announce!:()=>void
  const started=new Promise<void>(resolve=>{announce=resolve})
  let release!:()=>void
  const blocked=new Promise<void>(resolve=>{release=resolve})
  await page.route('**/versions/'+source.version.id+'/download',async route=>{
    announce()
    await blocked
    await route.abort().catch(()=>{})
  })
  try {
    const row=await localTask(page,'txt-docx',source.id)
    await started
    await expect(page).toHaveURL(/\/tasks\?highlight=device-/)
    await expect(row.getByText('Reading fixed document revisions')).toBeVisible()
    await page.reload()
    await expect(page.locator('.task-row.highlighted').getByText('Interrupted',{exact:true})).toBeVisible()
  } finally {
    release()
    await page.unrouteAll({behavior:'ignoreErrors'})
  }
  const fabricated=await request.post('/api/v1/tasks/device-fake/result',{data:'untrusted result'})
  expect(fabricated.status()).toBe(404)
})

test('round trips Pandoc documents using the default offline engine',async({page,request,context,baseURL,browserName})=>{
  test.setTimeout(180000)
  const outside:string[]=[]
  const origin=new URL(baseURL!).origin
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if (url.origin===origin) return route.continue()
    outside.push(url.origin)
    return route.abort()
  })

  const mark=await upload(request,'Handbook-'+browserName+'.md','# 项目手册\n\nAn editable paragraph.\n')
  const start=Date.now()
  await localTask(page,'md-docx',mark.id)
  const word=unzipSync(await download(page))
  expect(strFromU8(word['word/document.xml']!)).toContain('项目手册')
  const docxMs=Date.now()-start
  const timing=await phaseTimings(page)

  const report=await upload(request,'Report-'+browserName+'.docx',await fixture('report.docx'))
  await localTask(page,'docx-md',report.id)
  const markdown=(await download(page)).toString()
  expect(markdown).toContain('# GoDocs report / 项目报告')
  expect(markdown).toContain('A bilingual document with a real table and image.')
  expect(markdown).toContain('总数')
  expect(markdown).toMatch(/Item\s+总数/u)
  expect(markdown).toMatch(/Documents\s+12/u)
  await localTask(page,'docx-html',report.id)
  const html=(await download(page)).toString()
  expect(html).toContain('项目报告')
  expect(html).toContain('<table>')
  expect(html).not.toMatch(/<(script|img|iframe|link)\b/i)

  await localTask(page,'md-epub',mark.id)
  const epub=await download(page)
  expect(strFromU8(unzipSync(epub).mimetype!)).toBe('application/epub+zip')
  const ebook=await upload(request,'Book-'+browserName+'.epub',epub)
  await localTask(page,'epub-md',ebook.id)
  expect((await download(page)).toString()).toContain('An editable paragraph.')

  const fragment=await upload(request,'Unsafe-'+browserName+'.html',
    '<html><body><h1>Safe heading</h1><script>UNSAFE_SCRIPT</script><img src="https://example.invalid/image.png"><p>可编辑内容</p></body></html>')
  await localTask(page,'html-docx',fragment.id)
  const safe=strFromU8(unzipSync(await download(page))['word/document.xml']!)
  expect(safe).toContain('可编辑内容')
  expect(safe).not.toContain('UNSAFE_SCRIPT')
  expect(outside).toEqual([])
  console.log(`${browserName} Pandoc cold Markdown-to-DOCX end-to-end ms: ${docxMs}; phases ${JSON.stringify(timing)}`)
})
