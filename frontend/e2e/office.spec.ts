import {expect, test} from '@playwright/test'
import type {Page} from '@playwright/test'
import {appendFile, readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {strFromU8, unzipSync} from 'fflate'

const marker = 'GoDocs live save verification'
const fixture = (name:string) => readFile(new URL('../../testdata/'+name,import.meta.url))
const frame = (page:Page) => page.frameLocator('.office-frame iframe')

test.use({ignoreHTTPSErrors: process.env.GODOCS_E2E_TEST_CERT === '1'})

const formats = [
  {
    ext:'docx', file:'plain.docx', part:'word/document.xml',
    async edit(page:Page) {
      const canvas = frame(page).locator('#id_viewer')
      const bounds = await canvas.boundingBox({timeout:12000})
      expect(bounds).toBeTruthy()
      await canvas.click({position:{x:Math.floor(bounds!.width/2),y:140},force:true})
      await page.keyboard.press('Control+End')
      await page.keyboard.press('Enter')
      await page.keyboard.type(marker,{delay:25})
    },
    verify(xml:string) {expect(xml).toContain(marker)},
  },
  {
    ext:'xlsx', file:'workbook.xlsx', part:'xl/worksheets/sheet1.xml',
    async edit(page:Page) {
      const cell = frame(page).locator('#ce-cell-name')
      for (const [name,value] of [['D1','73'],['D2','=SUM(D1,2)']] as const) {
        await cell.fill(name)
        await cell.press('Enter')
        await page.keyboard.type(value,{delay:25})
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
    async edit(page:Page) {
      const canvas = frame(page).locator('#id_viewer')
      const bounds = await canvas.boundingBox({timeout:12000})
      expect(bounds).toBeTruthy()
      await canvas.dblclick({position:{x:Math.floor(bounds!.width/2),y:100},force:true})
      await page.keyboard.press('End')
      await page.keyboard.press('Space')
      await page.keyboard.type(marker,{delay:25})
    },
    verify(xml:string) {expect(xml).toContain(marker)},
  },
]

for (const format of formats) {
  test('previews, edits and stores '+format.ext.toUpperCase()+' through the live same-origin editor',async({page,request,browserName,baseURL})=>{
    test.skip(!process.env.GODOCS_E2E_BASE_URL || browserName !== 'chromium','requires the Compose Docs service and Chromium')
    test.setTimeout(195_000)
    await page.setViewportSize({width:1440,height:980})
    const uploaded = await request.post('/api/v1/uploads?name=Office-save-'+Date.now()+'.'+format.ext,{
      data:await fixture(format.file), headers:{'Content-Type':'application/octet-stream'},
    })
    expect(uploaded.status()).toBe(201)
    const {id,version:before} = await uploaded.json() as {id:string;version:{id:string}}
    const workspace = page.locator('.office-frame')
    const origin = new URL(baseURL!).origin
    const sockets:string[] = []
    page.on('websocket',socket=>sockets.push(socket.url()))
    const previewConfig = page.waitForResponse(response=>response.url().endsWith('/editors/sessions') && response.status()===201)
    await page.goto('/editor/'+id)
    const preview = await (await previewConfig).json()
    expect(preview.script).toMatch(/^\/office\//)
    expect(preview.config.editorConfig.mode).toBe('view')
    expect(preview.config.document.permissions.edit).toBe(false)
    await expect(workspace).toHaveAttribute('data-ready','true',{timeout:55000})
    expect(new URL(await workspace.locator('iframe').getAttribute('src') ?? '',origin).origin).toBe(origin)

    await page.getByRole('button',{name:'Edit',exact:true}).click()
    await expect(workspace).toHaveAttribute('data-ready','true',{timeout:55000})
    await format.edit(page)
    await expect(workspace).toHaveAttribute('data-modified','true',{timeout:12000})
    await expect(workspace).toHaveAttribute('data-modified','false',{timeout:24000})
    await expect.poll(()=>sockets.some(url=>new URL(url).pathname.startsWith('/office/'))).toBeTruthy()
    page.once('dialog',dialog=>dialog.accept())
    await page.getByRole('link',{name:'Documents',exact:true}).click()

    await expect.poll(async()=>{
      const response=await request.get('/api/v1/documents/'+id+'/versions')
      const history=await response.json() as {id:string;source:string}[]
      return history[0]?.source.startsWith('office:') && history.some(entry=>entry.id===before.id)
    },{timeout:58000,intervals:[1000,2000,3000]}).toBeTruthy()
    const saved=await request.get('/api/v1/documents/'+id+'/download')
    expect(saved.ok()).toBeTruthy()
    expect(saved.headers().etag).not.toBe('"'+before.id+'"')
    const body = await saved.body()
    const output = unzipSync(body)
    const content = output[format.part]
    if (!content) throw new Error('The saved file is missing '+format.part)
    format.verify(strFromU8(content))
    await page.goto('/editor/'+id)
    await expect(workspace).toHaveAttribute('data-ready','true',{timeout:55000})
    if (process.env.GODOCS_E2E_SAVED_OFFICE) {
      const proof = {id, etag:saved.headers().etag, previous:before.id, sha256:createHash('sha256').update(body).digest('hex')}
      await appendFile(process.env.GODOCS_E2E_SAVED_OFFICE,JSON.stringify(proof)+'\n')
    }
  })
}
