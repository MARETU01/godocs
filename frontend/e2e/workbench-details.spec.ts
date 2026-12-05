import {expect,test} from '@playwright/test'
import type {Locator} from '@playwright/test'

test('expands and closes the last sidebar panel with the activity bar control',async({page})=>{
  await page.goto('/')
  const rail=page.getByRole('navigation',{name:'Workspace'})
  const expand=rail.getByRole('button',{name:'Expand sidebar'})
  const close=rail.getByRole('button',{name:'Close sidebar'})
  const charts=page.getByRole('complementary',{name:'Chart details'})

  await expect(page.getByRole('complementary',{name:'Documents'})).toBeVisible()
  await rail.getByRole('button',{name:'Chart details'}).click()
  await expect(charts).toBeVisible()
  await expect(close).toHaveAttribute('aria-controls',await charts.getAttribute('id') ?? '')
  await close.press('Enter')
  await expect(charts).toHaveCount(0)
  await expect(expand).toBeFocused()
  await expect(expand).toHaveAttribute('aria-expanded','false')

  await page.reload()
  await expect(expand).toBeVisible()
  await expand.press('Space')
  await expect(charts).toBeVisible()
  await expect(close).toHaveAttribute('aria-expanded','true')
  await page.reload()
  await expect(charts).toBeVisible()

  await page.setViewportSize({width:390,height:720})
  await expect(expand).toBeVisible()
  await expand.click()
  await expect(charts).toBeVisible()
  await close.click()
  await expect(charts).toHaveCount(0)
  await expect(expand).toBeVisible()
})

test('shows live Markdown diagrams and table details, and follows the active CSV',async({page,request,browserName})=>{
  const markdown=[
    '# Figures','','```mermaid','flowchart LR','  Start --> Finish','```','',
    '| Item | Count |','| --- | --- |','| Pages | 12 |',
  ].join('\n')
  const name='Charts-'+browserName+'.md'
  const added=await request.post('/api/v1/uploads?name='+name,{data:markdown,headers:{'Content-Type':'application/octet-stream'}})
  expect(added.status()).toBe(201)
  const csv='Data-'+browserName+'.csv'
  const uploaded=await request.post('/api/v1/uploads?name='+csv,{data:'item,count,note\nPages,12,Test',headers:{'Content-Type':'application/octet-stream'}})
  expect(uploaded.status()).toBe(201)
  await page.goto('/editor/'+(await added.json()).id)
  const toggle=page.getByRole('button',{name:'Chart details',exact:true})
  await toggle.click()
  const sidebar=page.getByRole('complementary',{name:'Chart details'})
  await expect(toggle).toHaveAttribute('aria-expanded','true')
  await sidebar.getByText('Markdown table',{exact:true}).click()
  await expect(sidebar.getByText('1 row · 2 columns')).toBeVisible()
  await expect(sidebar.getByText('Item · Count')).toBeVisible()
  await sidebar.getByText('Mermaid diagram',{exact:true}).click()
  await expect(sidebar.getByRole('img',{name:'Mermaid diagram'})).toBeVisible()
  await expect(sidebar.getByLabel('Source')).toContainText('Start --> Finish')
  await page.getByLabel('Auto-save').uncheck()
  await page.getByRole('button',{name:'Source',exact:true}).click()
  await page.locator('.cm-content').fill(markdown+'\n| Figures | 2 |')
  await sidebar.getByText('Markdown table',{exact:true}).click()
  await expect(sidebar.getByText('2 rows · 2 columns')).toBeVisible()
  await page.getByRole('button',{name:'Documents',exact:true}).click()
  await page.getByRole('treeitem',{name:csv}).click()
  await toggle.click()
  await expect(sidebar.getByText('2 rows · 3 columns')).toBeVisible()
  await toggle.click()
  await expect(sidebar).toHaveCount(0)
})

test('drops a directory tree into an existing workspace folder',async({page,request,browserName})=>{
  const folder='Drop target '+browserName
  const local='Local folder '+browserName
  const created=await request.post('/api/v1/documents',{data:{kind:'folder',name:folder}})
  expect(created.status()).toBe(201)
  await page.goto('/')
  const target=page.getByRole('treeitem',{name:folder})
  const dispatch=(location:Locator,type:'dragover'|'drop')=>location.evaluate((node,{type,local})=>{
    const file=(name:string,contents:string)=>({name,isDirectory:false,isFile:true,file:(accept:(value:File)=>void)=>{
      queueMicrotask(()=>accept(new File([contents],name,{type:'text/plain'})))
    }})
    const directory=(name:string,batches:unknown[][])=>({name,isDirectory:true,isFile:false,createReader:()=>{
      let batch=0
      return {readEntries:(accept:(entries:unknown[])=>void)=>queueMicrotask(()=>accept(batches[batch++] ?? []))}
    }})
    const data=new DataTransfer()
    data.items.add(new File([''],local))
    Object.defineProperty(data,'items',{value:[{kind:'file',webkitGetAsEntry:()=>directory(local,[
      [file('readme.txt','root of the dropped folder')],
      [directory('Nested',[[file('notes.txt','nested contents')]]),directory('Empty',[])],
    ])}]})
    node.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:data}))
  },{type,local})
  await dispatch(target,'dragover')
  await expect(page.getByRole('status').filter({hasText:'Drop files or folders into '+folder})).toBeVisible()
  await dispatch(target,'drop')
  const prefix=folder+'/'+local
  const contents=(path:string)=>request.get('/api/v1/documents',{params:{folder:path}}).then(response=>response.json())
  await expect.poll(async()=>(await contents(prefix+'/Nested')).items.map((item:{name:string})=>item.name)).toEqual(['notes.txt'])
  await expect.poll(async()=>(await contents(prefix)).items.map((item:{name:string})=>item.name)).toEqual(['Empty','Nested','readme.txt'])
  const child=(await contents(prefix+'/Nested')).items[0]
  expect(await (await request.get('/api/v1/documents/'+child.id+'/content')).text()).toBe('nested contents')
  await expect(target).toHaveAttribute('aria-expanded','true')
  await expect(page.getByRole('treeitem',{name:local,exact:true}).and(page.getByTitle(prefix,{exact:true}))).toBeVisible()

  await dispatch(page.getByRole('main',{name:'Workspace'}),'drop')
  await expect.poll(async()=>(await contents(local+'/Nested')).items.map((item:{name:string})=>item.name)).toEqual(['notes.txt'])
})
