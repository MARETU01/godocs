import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('creates, saves, reopens and converts a Markdown document', async ({page, request, browserName}) => {
  const name = 'Notes-' + browserName
  await page.goto('/')
  await expect(page.getByRole('heading',{name:'Document workspace'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Word to PDF',exact:true})).toBeVisible()
  await page.locator('.workspace-launcher').getByRole('button',{name:'New document'}).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('heading',{name:name+'.md'})).toBeVisible()
  await page.getByLabel('Auto-save').uncheck()
  const editor=page.locator('.cm-content')
  await editor.fill('# Browser verification\n\n中文 and **Markdown**.')
  await expect(page.getByRole('heading',{name:'Browser verification'})).toBeVisible()
  const committed=page.waitForResponse(response => response.request().method()==='PUT' && /\/api\/v1\/documents\/[a-f0-9]+\/content$/.test(response.url()))
  await page.getByRole('button',{name:'Save',exact:true}).click()
  expect((await committed).ok()).toBeTruthy()
  await expect(page.locator('.status-save')).toHaveText('Saved')
  await page.reload()
  await expect(page.locator('.cm-content')).toContainText('Browser verification')
  await page.getByRole('button',{name:'Version history'}).click()
  await expect(page.getByText('Text edit')).toBeVisible()
  await page.getByRole('button',{name:'Close'}).click()
  await page.locator('.dock-document').getByRole('link',{name:'Convert',exact:true}).click()
  await page.getByRole('button',{name:'Markdown to HTML',exact:true}).click()
  await expect(page.getByRole('checkbox',{name:name+'.md'})).toBeChecked()
  await page.getByRole('button',{name:'Start task'}).click()
  await expect(page.getByText('Completed',{exact:true}).first()).toBeVisible()
  const href=await page.locator('.task-row.highlighted').getByRole('link',{name:/Download/}).getAttribute('href')
  expect(href).toBeTruthy()
  const result=await request.get(href!)
  expect(result.ok()).toBeTruthy()
  expect(await result.text()).toContain('<h1>Browser verification</h1>')
})

test('uploads through the workspace and applies Chinese and dark mode on a narrow screen', async ({page,browserName}) => {
  await page.setViewportSize({width:360,height:760})
  await page.goto('/documents?upload=1')
  const name='Upload-'+browserName+'.txt'
  const upload=page.waitForResponse(response=>response.request().method()==='POST' && response.url().includes('/api/v1/uploads?'))
  await page.getByRole('tabpanel').getByLabel('Choose files',{exact:true}).setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from('Real upload bytes')})
  expect((await upload).status()).toBe(201)
  await page.getByRole('textbox',{name:'Search documents'}).fill(name)
  await expect(page.getByRole('link',{name})).toBeVisible()
  await page.locator('.activity-bar').getByRole('link',{name:'Settings'}).click()
  await page.getByRole('radio',{name:'System'}).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio',{name:'Light',exact:true})).toBeChecked()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio',{name:'Dark',exact:true})).toBeChecked()
  const engines = page.locator('summary').filter({hasText:'Engine status'})
  await expect(page.getByText('ZetaOffice',{exact:true})).toBeHidden()
  await engines.press('Enter')
  await expect(page.getByText('ZetaOffice',{exact:true})).toBeVisible()
  await page.getByRole('radio',{name:'Server only',exact:true}).check()
  await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('zh-CN')
  await expect(page.getByRole('heading',{name:'设置',exact:true})).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await expect(page.locator('html')).toHaveAttribute('lang','zh-CN')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.reload()
  await expect(page.getByRole('radio',{name:'深色',exact:true})).toBeChecked()
  await expect(page.getByRole('radio',{name:'仅服务器处理',exact:true})).toBeChecked()
  await expect(page.getByRole('combobox',{name:'语言',exact:true})).toHaveValue('zh-CN')
})

function textPdf() {
  const content='BT /F1 18 Tf 72 720 Td (Selectable PDF text) Tj ET\n'
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+content.length+' >>\nstream\n'+content+'endstream',
  ]
  let document='%PDF-1.4\n'
  const offsets=objects.map((body,i)=>{
    const offset=document.length
    document+=(i+1)+' 0 obj\n'+body+'\nendobj\n'
    return offset
  })
  const table=document.length
  document+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')
  document+='trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+table+'\n%%EOF\n'
  return Buffer.from(document)
}

test('renders a genuine PDF and searches its text layer',async({page,request,browserName})=>{
  const response=await request.post('/api/v1/uploads?name=Searchable-'+browserName+'.pdf',{data:textPdf(),headers:{'Content-Type':'application/octet-stream'}})
  expect(response.status()).toBe(201)
  const {id}=await response.json() as {id:string}
  await page.goto('/editor/'+id)
  await expect(page.locator('.textLayer')).toContainText('Selectable PDF text')
  await page.getByRole('textbox',{name:'Search PDF text'}).fill('selectable')
  await page.getByRole('button',{name:'Search PDF text'}).click()
  await expect(page.getByText('Match found on page 1.')).toBeVisible()
})

test('renders Markdown tables, mathematics and diagrams with active HTML omitted', async ({page,request,browserName}) => {
  const source = await readFile(new URL('../../testdata/sample.md',import.meta.url),'utf8')
  const response=await request.post('/api/v1/uploads?name=Markdown-fixture-'+browserName+'.md',{
    data:source+'\n\n<script>window.untrustedMarkdown = true</script>\n',
    headers:{'Content-Type':'application/octet-stream'},
  })
  expect(response.status()).toBe(201)
  const {id}=await response.json() as {id:string}
  await page.goto('/editor/'+id)
  await expect(page.getByRole('table')).toContainText('Pages')
  await expect(page.locator('.katex')).toBeVisible()
  const diagram = page.getByRole('img',{name:'Mermaid diagram'})
  await expect(diagram).toBeVisible()
  await expect(diagram).toHaveJSProperty('complete',true)
  expect(await page.evaluate(()=>'untrustedMarkdown' in window)).toBe(false)
})
test('offers a read-only PDF preview alongside Office editing',async({page,request,browserName})=>{
  test.skip(Boolean(process.env.GODOCS_E2E_BASE_URL) || browserName !== 'chromium','uses the embedded developer server and its LibreOffice WASM runtime')
  test.setTimeout(95000)
  const source = await readFile(new URL('../../testdata/plain.docx',import.meta.url))
  const result = await request.post('/api/v1/uploads?name=Office-fallback.docx',{
    data:source,headers:{'Content-Type':'application/octet-stream'},
  })
  expect(result.status()).toBe(201)
  const {id,version} = await result.json() as {id:string;version:{id:string}}
  await page.goto('/editor/'+id)
  await expect(page.getByRole('link',{name:'Edit',exact:true})).toHaveAttribute('href','/office-editor/'+id)
  await expect(page.locator('.pdf-page canvas').first()).toBeVisible({timeout:75000})
  const original = await request.get('/api/v1/documents/'+id+'/download')
  expect(original.headers().etag).toBe('"'+version.id+'"')
  expect(await original.body()).toEqual(source)
})
