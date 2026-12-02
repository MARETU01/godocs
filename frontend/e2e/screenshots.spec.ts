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
  for (const [name, fixture] of examples) {
    const response = await request.post('/api/v1/uploads?name=' + encodeURIComponent(name!),{
      data:await readFile(new URL('../../testdata/'+fixture,import.meta.url)),
      headers:{'Content-Type':'application/octet-stream'},
    })
    expect(response.status()).toBe(201)
  }
  for (const [locale,heading] of [['en-US','Documents'],['zh-CN','文档']] as const) {
    const page = await browser.newPage({
      locale, viewport:{width:1440,height:940}, colorScheme:'light',
      baseURL:'http://127.0.0.1:' + (process.env.GODOCS_E2E_PORT || 19816),
    })
    try {
      await page.goto('/documents')
      await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible()
      await expect(page.getByRole('link',{name:'Planning notes.md'})).toBeVisible()
      const file = new URL('../../docs/images/workspace.'+(locale==='en-US'?'en':'zh-CN')+'.png',import.meta.url)
      await page.screenshot({path:fileURLToPath(file),animations:'disabled'})
    } finally { await page.close() }
  }
})
