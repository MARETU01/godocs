import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const examples = [
  ['Planning notes.md','sample.md'],
  ['Quarterly figures.xlsx','workbook.xlsx'],
  ['Release brief.docx','plain.docx'],
  ['Scanned receipt.pdf','scanned.pdf'],
]

test('captures the document workspace in both locales',async ({ browser, request, browserName }) => {
  test.skip(process.env.GODOCS_CAPTURE_DOCS !== '1' || browserName !== 'chromium','documentation capture')
  if (process.env.GODOCS_E2E_BASE_URL) throw new Error('Capture requires the isolated local test server')
  const folder=await request.post('/api/v1/documents',{data:{name:'Reference',kind:'folder'}})
  expect(folder.status()).toBe(201)
  let notes=''
  for (const [name, fixture] of examples) {
    const params = new URLSearchParams({name:name!,folder:fixture==='scanned.pdf' ? 'Reference' : ''})
    const response = await request.post('/api/v1/uploads?'+params,{
      data:await readFile(new URL('../../testdata/'+fixture,import.meta.url)),
      headers:{'Content-Type':'application/octet-stream'},
    })
    expect(response.status()).toBe(201)
    if (fixture==='sample.md') notes=(await response.json()).id
  }
  for (const [locale,launcher,split,preview,resize] of [
    ['en-US','Launcher','Split right','Preview','Resize panes'],
    ['zh-CN','启动器','向右分屏','预览','调整分屏大小'],
  ] as const) {
    const page = await browser.newPage({
      locale, viewport:{width:1440,height:940}, colorScheme:'light',
      baseURL:'http://127.0.0.1:' + (process.env.GODOCS_E2E_PORT || 19816),
    })
    try {
      await page.goto('/editor/'+notes)
      await page.getByRole('treeitem',{name:'Reference',exact:true}).click()
      await page.getByRole('button',{name:launcher,exact:true}).click()
      await page.getByRole('tab',{name:launcher,exact:true}).click({button:'right'})
      await page.getByRole('menuitem',{name:split,exact:true}).click()
      await page.getByRole('separator',{name:resize}).press('ArrowRight')
      await expect(page.getByRole('tabpanel',{name:'Planning notes.md'})).toBeVisible()
      await page.getByRole('button',{name:preview,exact:true}).click()
      await expect(page.getByRole('table')).toBeVisible()
      await expect(page.locator('.diagram')).toHaveJSProperty('complete',true)
      const file = new URL('../../docs/images/workspace.'+(locale==='en-US'?'en':'zh-CN')+'.png',import.meta.url)
      await page.screenshot({path:fileURLToPath(file),animations:'disabled'})
    } finally { await page.close() }
  }
})
