import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

async function upload(request: APIRequestContext, name: string, csv: string) {
  const response = await request.post('/api/v1/uploads?name='+name+'.csv',{
    data:Buffer.from(csv),headers:{'Content-Type':'application/octet-stream'},
  })
  expect(response.status()).toBe(201)
  return await response.json() as {id:string;version:{id:string}}
}

test('previews and edits CSV cells with the keyboard on a narrow screen',async({page,request,browserName})=>{
  await page.setViewportSize({width:360,height:760})
  const tail = Array.from({length:39},(_,index)=>'row-'+(index+1)+',').concat(
    Array.from({length:17},(_,index)=>'field-'+(index+1)).join(',')).join('\r\n')
  const source = '\uFEFFitem,note\r\n"green, tea","first\r\nsecond ""line"""\r\ntrailing,\r\n'+tail
  const {id,version} = await upload(request,'Grid-'+browserName,source)
  const path = '/api/v1/documents/'+id
  await page.goto('/editor/'+id)
  await page.getByLabel('Auto-save').uncheck()
  const table = page.getByRole('table',{name:'CSV table'})
  await expect(table.getByRole('columnheader',{name:'B',exact:true})).toBeVisible()
  await expect(table.getByRole('button',{name:'Cell B2, first second "line"'})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

  await table.getByRole('button',{name:'Cell A1, item'}).focus()
  await page.keyboard.press('ArrowDown')
  await expect(table.getByRole('button',{name:'Cell A2, green, tea'})).toBeFocused()
  await page.keyboard.press('Enter')
  const input = table.getByRole('textbox',{name:'Cell A2'})
  await expect(input).toBeFocused()
  await input.fill('中文, "茶"')
  await input.press('Enter')
  await expect(table.getByRole('button',{name:'Cell A2, 中文, "茶"'})).toBeFocused()

  const saving = page.waitForResponse(response=>response.request().method()==='PUT' && response.url().endsWith(path+'/content'))
  await page.keyboard.press('Control+s')
  const saved = await saving
  expect(saved.status()).toBe(200)
  expect(saved.request().headers()['if-match']).toBe('"'+version.id+'"')
  expect(await (await request.get(path+'/download')).body()).toEqual(Buffer.from(source.replace('"green, tea"','"中文, ""茶"""')))
  expect(await (await request.get(path+'/versions/'+version.id+'/download')).body()).toEqual(Buffer.from(source))
  await page.reload()
  await expect(table.getByRole('button',{name:'Cell A2, 中文, "茶"'})).toBeVisible()

  await page.getByRole('button',{name:'Next rows'}).click()
  await page.getByRole('button',{name:'Next columns'}).click()
  await expect(table.getByRole('button',{name:'Cell Q43, field-17'})).toBeVisible()
})

test('keeps invalid CSV available for source repair and rejects invalid or stale saves',async({page,request,browserName})=>{
  const broken = 'item,note\r\ntea,"unclosed'
  const {id,version} = await upload(request,'Broken-'+browserName,broken)
  const path = '/api/v1/documents/'+id
  const headers = {'Content-Type':'text/plain','If-Match':'"'+version.id+'"'}
  const rejected = await request.put(path+'/content',{headers,data:'item,note\ntea,"still unclosed'})
  expect(rejected.status()).toBe(415)
  expect(await (await request.get(path+'/download')).text()).toBe(broken)

  await page.goto('/editor/'+id)
  await expect(page.getByText(/invalid quoting at record 2/)).toBeVisible()
  await page.getByRole('button',{name:'Source',exact:true}).click()
  await page.getByLabel('Auto-save').uncheck()
  await page.locator('.cm-content').fill('item,note\ntea,repaired')
  await page.getByRole('button',{name:'CSV table',exact:true}).click()
  await expect(page.getByRole('button',{name:'Cell B2, repaired'})).toBeVisible()
  const saving = page.waitForResponse(response=>response.request().method()==='PUT' && response.url().endsWith(path+'/content'))
  await page.getByRole('button',{name:'Save',exact:true}).click()
  expect((await saving).status()).toBe(200)
  const stale = await request.put(path+'/content',{headers,data:'item,note\ntea,stale'})
  expect(stale.status()).toBe(409)
  expect(await (await request.get(path+'/download')).text()).toBe('item,note\ntea,repaired')
})
