import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'

test('edits a genuine Word document and reads the committed revision', async ({page,request,browserName}) => {
  test.skip(!process.env.GODOCS_E2E_BASE_URL || browserName !== 'chromium', 'requires a live Docs service and Chromium')
  test.setTimeout(180_000)
  await page.setViewportSize({width:1440,height:980})
  const source=await readFile(new URL('../../testdata/plain.docx',import.meta.url))
  const name='Office-save-'+Date.now()+'.docx'
  const uploaded=await request.post('/api/v1/uploads?name='+name, {data:source,headers:{'Content-Type':'application/octet-stream'}})
  expect(uploaded.status()).toBe(201)
  const {id}=await uploaded.json() as {id:string}
  await page.goto('/editor/'+id)
  await expect(page.locator('.office-frame')).toHaveAttribute('data-ready','true',{timeout:90_000})
  const editor=page.frameLocator('.office-frame iframe')
  const documentView=editor.locator('#editor_sdk')
  await expect(documentView).toBeVisible()
  const bounds=await documentView.boundingBox()
  expect(bounds).toBeTruthy()
  await documentView.click({position:{x: Math.floor(bounds!.width / 2),y:140}})
  await page.keyboard.press('Control+End')
  await page.keyboard.press('Enter')
  const marker='GoDocs live save verification'
  await page.keyboard.type(marker,{delay:25})
  await editor.locator('#id-toolbar-btn-save').click()
  await expect.poll(async()=>{
    const response=await request.get('/api/v1/documents/'+id+'/versions')
    const history=await response.json() as {source:string}[]
    return history.some(version=>version.source.startsWith('office:'))
  },{timeout:70_000, intervals:[1000,2000,3000]}).toBeTruthy()
  await page.getByRole('link',{name:'Documents',exact:true}).click()
  const saved=await request.get('/api/v1/documents/'+id+'/download')
  expect(saved.ok()).toBeTruthy()
  const text=execFileSync(process.env.GODOCS_PYTHON || 'python3',[
    '-c','import io, sys, zipfile, xml.etree.ElementTree as ET; root = ET.fromstring(zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).read("word/document.xml")); print("".join(node.text or "" for node in root.iter() if node.tag.endswith("}t")))',
  ],{input:await saved.body(),encoding:'utf8'})
  expect(text).toContain(marker)
})
