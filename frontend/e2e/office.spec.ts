import {expect, test} from '@playwright/test'
import type {Locator, Page} from '@playwright/test'
import {appendFile, readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {strFromU8, unzipSync} from 'fflate'

const marker = 'GoDocs live save verification'
const imeMarker = '中文输入测试，'
const supplementary = '𠮷'
const directText = '直接输入'
const suffix = ' after '
const replacedText = '选区'
const fixture = (name:string) => readFile(new URL('../../testdata/'+name,import.meta.url))

test.use({ignoreHTTPSErrors: process.env.GODOCS_E2E_TEST_CERT === '1'})

const formats = [
  {
    ext:'docx', file:'plain.docx', part:'word/document.xml',
    async edit(page:Page,canvas:Locator) {
      const bounds = await canvas.boundingBox()
      await canvas.click({position:{x:Math.floor(bounds!.width/2),y:220}})
      const input = page.frameLocator('.office-frame iframe').locator('#writer-input')
      await expect(input).toBeFocused()
      const ime = await page.context().newCDPSession(page)
      try {
        await page.keyboard.type(marker+' ')
        await ime.send('Input.imeSetComposition',{text:'zhongwen',selectionStart:8,selectionEnd:8})
        await expect(input).toHaveValue('zhongwen')
        await ime.send('Input.imeSetComposition',{text:imeMarker,selectionStart:imeMarker.length,selectionEnd:imeMarker.length})
        await ime.send('Input.insertText',{text:imeMarker})
        await ime.send('Input.imeSetComposition',{text:'cancelled draft',selectionStart:15,selectionEnd:15})
        await ime.send('Input.imeSetComposition',{text:'',selectionStart:0,selectionEnd:0})
        await ime.send('Input.insertText',{text:directText+supplementary})
        await page.keyboard.type(suffix+'XX')
        await page.keyboard.press('Shift+ArrowLeft')
        await page.keyboard.press('Shift+ArrowLeft')
        await ime.send('Input.imeSetComposition',{text:replacedText,selectionStart:2,selectionEnd:2})
        await ime.send('Input.insertText',{text:replacedText})
      } finally {
        await ime.detach()
      }
    },
    verify(xml:string) {
      const paragraphs = (xml.match(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) ?? []).map(paragraph =>
        [...paragraph.matchAll(/<w:t\b[^>]*>([^<]*)<\/w:t>/g)].map(run=>run[1]).join(''))
      expect(paragraphs.some(text=>text.includes(marker+' '+imeMarker+directText+supplementary+suffix+replacedText))).toBe(true)
      expect(paragraphs.join('')).not.toContain('XX')
      expect(xml.split(imeMarker)).toHaveLength(2)
      expect(xml.split(supplementary)).toHaveLength(2)
      expect(xml.split(directText)).toHaveLength(2)
      expect(xml).not.toContain('zhongwen')
      expect(xml).not.toContain('cancelled draft')
    },
  },
  {
    ext:'xlsx', file:'workbook.xlsx', part:'xl/worksheets/sheet1.xml',
    async edit(page:Page,canvas:Locator) {
      // Calc's name box selects a cell without relying on spreadsheet column widths.
      for (const [name,value] of [['D1','73'],['D2','=SUM(D1,2)']] as const) {
        await canvas.click({position:{x:55,y:118}})
        await page.keyboard.press('Control+a')
        await page.keyboard.type(name)
        await page.keyboard.press('Enter')
        await page.keyboard.type(value)
        await page.keyboard.press('Enter')
      }
    },
    verify(xml:string) {
      expect(xml).toMatch(/<c\b[^>]*\br="D1"[^>]*>\s*<v>73<\/v>/)
      expect(xml).toMatch(/<c\b[^>]*\br="D2"[^>]*>\s*<f[^>]*>SUM\(D1,2\)<\/f>/)
    },
  },
  {
    ext:'pptx', file:'slides.pptx', part:'ppt/slides/slide1.xml',
    async edit(page:Page,canvas:Locator) {
      // The slide is resized after Impress shows the thumbnails on the left.
      await expect(async()=>{
        const bounds = await canvas.boundingBox()
        await canvas.dblclick({position:{x:Math.round(bounds!.width*.395),y:Math.round(bounds!.height*.398)}})
        await page.keyboard.press('End')
        await page.keyboard.press('Space')
        await page.keyboard.type(marker)
        await page.keyboard.press('Escape')
        await expect(page.locator('.office-frame')).toHaveAttribute('data-modified','true',{timeout:900})
      }).toPass({timeout:12000})
    },
    verify(xml:string) {expect(xml).toContain(marker)},
  },
]

for (const format of formats) {
  test('edits, saves and reopens '+format.ext.toUpperCase()+' with bundled Office', async({page,request,baseURL,browserName})=>{
    test.skip(browserName !== 'chromium','live Office editing is verified on Chromium')
    test.setTimeout(130_000)
    await page.setViewportSize({width:1440,height:1050})
    const origin = new URL(baseURL!).origin
    const external:string[] = []
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue()
      external.push(new URL(route.request().url()).origin)
      return route.abort()
    })
    const bytes = await fixture(format.file)
    const uploaded = await request.post('/api/v1/uploads?name=Office-save-'+Date.now()+'.'+format.ext,{
      data:bytes, headers:{'Content-Type':'application/octet-stream'},
    })
    expect(uploaded.status()).toBe(201)
    const {id,version:before} = await uploaded.json() as {id:string;version:{id:string}}
    const resource = '/api/v1/documents/'+id
    const workspace = page.locator('.office-frame')
    const canvas = page.frameLocator('.office-frame iframe').locator('#qtcanvas')
    await page.goto('/editor/'+id)
    expect(await page.evaluate(()=>crossOriginIsolated)).toBe(true)
    await Promise.all([
      page.waitForURL('**/office-editor/'+id),
      page.getByRole('link',{name:'Edit',exact:true}).click(),
    ])
    expect(await page.evaluate(()=>crossOriginIsolated)).toBe(true)
    await expect(workspace).toHaveAttribute('data-ready','true',{timeout:90_000})
    await expect.poll(async()=>(await canvas.screenshot()).length,{timeout:15_000}).toBeGreaterThan(15_000)
    await format.edit(page,canvas)
    await expect(workspace).toHaveAttribute('data-modified','true')
    if (format.ext==='docx' && !process.env.GODOCS_E2E_SAVED_OFFICE) {
      const instance = await workspace.locator('iframe').elementHandle()
      await canvas.evaluate(node=>node.setAttribute('data-session-proof','same'))
      const tab = page.getByRole('tab',{name:/^Office-save-.*\.docx$/})
      await page.getByRole('button',{name:'Launcher',exact:true}).click()
      await expect(page.getByRole('heading',{name:'Document workspace'})).toBeVisible()
      await tab.click({button:'right'})
      await page.getByRole('menuitem',{name:'Split right'}).click()
      await expect(page.getByRole('tablist')).toHaveCount(2)
      expect(await instance!.evaluate(node=>node.isConnected)).toBe(true)
      await expect(canvas).toHaveAttribute('data-session-proof','same')
      await expect(workspace).toHaveAttribute('data-modified','true')
      await page.getByRole('button',{name:/^Close Office-save-.*\.docx$/}).click()
      await expect(page.getByRole('dialog',{name:'Unsaved documents'})).toBeVisible()
      await page.getByRole('button',{name:'Cancel',exact:true}).click()
      await tab.click({button:'right'})
      await page.getByRole('menuitem',{name:'Move to pane 1'}).click()
      await page.getByRole('button',{name:'Pane actions'}).last().click()
      await page.getByRole('menuitem',{name:'Close empty pane'}).click()
      await page.frameLocator('.office-frame iframe').locator('#writer-input').focus()
    }
    const saving = page.waitForResponse(response=>new URL(response.url()).pathname===resource+'/office' &&
      response.request().method()==='PUT',{timeout:30_000})
    if (format.ext === 'docx') await page.keyboard.press('Control+s')
    else if (format.ext === 'xlsx') await canvas.click({position:{x:107,y:43}})
    else await page.getByRole('button',{name:'Save',exact:true}).click()
    const response = await saving
    expect(response.status(),await response.text()).toBe(200)
    expect(response.request().headers()['if-match']).toBe('"'+before.id+'"')
    await expect(workspace).toHaveAttribute('data-modified','false')
    const {version:after} = await response.json()
    const history = await (await request.get(resource+'/versions')).json()
    expect(history.map((version:{id:string})=>version.id)).toEqual([after.id,before.id])
    expect(history[0].source).toBe('office')
    expect(await (await request.get(resource+'/versions/'+before.id+'/download')).body()).toEqual(bytes)

    const saved = await request.get(resource+'/download')
    expect(saved.ok()).toBeTruthy()
    expect(saved.headers().etag).toBe('"'+after.id+'"')
    const body = await saved.body()
    const content = unzipSync(body)[format.part]
    if (!content) throw new Error('Missing OOXML part ' + format.part)
    format.verify(strFromU8(content))

    const opening = page.waitForResponse(response=>new URL(response.url()).pathname===resource+'/versions/'+after.id+'/download')
    await page.reload()
    expect((await opening).ok()).toBe(true)
    await expect(workspace).toHaveAttribute('data-ready','true',{timeout:90_000})
    expect(external).toEqual([])
    if (format.ext === 'docx' && !process.env.GODOCS_E2E_SAVED_OFFICE) {
      const restored = await request.post(resource+'/versions/'+before.id+'/restore',{headers:{'If-Match':'"'+after.id+'"'}})
      expect(restored.status()).toBe(200)
      const secondMarker = 'GoDocs unsaved conflict copy'
      await expect.poll(async()=>(await canvas.screenshot()).length,{timeout:15_000}).toBeGreaterThan(15_000)
      await canvas.click({position:{x:650,y:220}})
      await page.keyboard.press('Control+End')
      await page.keyboard.press('Enter')
      await page.keyboard.type(secondMarker)
      await expect(workspace).toHaveAttribute('data-modified','true')
      const conflicting = page.waitForResponse(response=>new URL(response.url()).pathname===resource+'/office' &&
        response.request().method()==='PUT')
      await page.getByRole('button',{name:'Save',exact:true}).click()
      expect((await conflicting).status()).toBe(409)
      const download = page.waitForEvent('download')
      await page.getByRole('button',{name:'Download unsaved copy'}).click()
      const draft = unzipSync(await readFile(await (await download).path()))[format.part]
      expect(draft && strFromU8(draft)).toContain(secondMarker)
      expect(await (await request.get(resource+'/download')).body()).toEqual(bytes)
    }
    if (process.env.GODOCS_E2E_SAVED_OFFICE) {
      const proof = {id, etag:saved.headers().etag, previous:before.id, sha256:createHash('sha256').update(body).digest('hex')}
      await appendFile(process.env.GODOCS_E2E_SAVED_OFFICE,JSON.stringify(proof)+'\n')
    }
  })
}
