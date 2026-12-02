import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'

test('edits a genuine Word document and reads the committed revision', async ({page,request,browserName}) => {
  test.skip(!process.env.GODOCS_E2E_BASE_URL || browserName !== 'chromium', 'requires a live Docs service and Chromium')
  test.setTimeout(165_000)
  await page.setViewportSize({width:1440,height:980})
  const source=await readFile(new URL('../../testdata/plain.docx',import.meta.url))
  const name='Office-save-'+Date.now()+'.docx'
  const uploaded=await request.post('/api/v1/uploads?name='+name, {data:source,headers:{'Content-Type':'application/octet-stream'}})
  expect(uploaded.status()).toBe(201)
  const {id}=await uploaded.json() as {id:string}
  const workspace=page.locator('.office-frame')
  await test.step('Open Word in the live editor',async()=>{
    await page.goto('/editor/'+id,{waitUntil:'domcontentloaded',timeout:20000})
    await expect(workspace).toHaveAttribute('data-ready','true',{timeout:55000})
  })
  const marker='GoDocs live save verification'
  await test.step('Type into Word and sync the changes to Docs',async()=>{
    const canvas=page.frameLocator('.office-frame iframe').locator('#id_viewer')
    const bounds=await canvas.boundingBox({timeout:12000})
    expect(bounds).toBeTruthy()
    await canvas.click({position:{x: Math.floor(bounds!.width / 2),y:140},force:true,timeout:12000})
    await page.keyboard.press('Control+End')
    await page.keyboard.press('Enter')
    await page.keyboard.type(marker,{delay:25})
    await expect(workspace).toHaveAttribute('data-modified','true',{timeout:10000})
    await expect(workspace).toHaveAttribute('data-modified','false',{timeout:20000})
    await page.getByRole('link',{name:'Documents',exact:true}).click({timeout:12000})
  })
  await test.step('Wait for the real Docs save callback',async()=>{
    await expect.poll(async()=>{
      const response=await request.get('/api/v1/documents/'+id+'/versions')
      const history=await response.json() as {source:string}[]
      return history.some(version=>version.source.startsWith('office:'))
    },{timeout:58000, intervals:[1000,2000,3000]}).toBeTruthy()
  })
  const saved=await request.get('/api/v1/documents/'+id+'/download')
  expect(saved.ok()).toBeTruthy()
  const text=execFileSync(process.env.GODOCS_PYTHON || 'python3',[
    '-c','import io, sys, zipfile, xml.etree.ElementTree as ET; root = ET.fromstring(zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).read("word/document.xml")); print("".join(node.text or "" for node in root.iter() if node.tag.endswith("}t")))',
  ],{input:await saved.body(),encoding:'utf8'})
  expect(text).toContain(marker)
})
