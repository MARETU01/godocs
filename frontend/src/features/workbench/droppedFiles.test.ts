import {expect,test} from 'vitest'
import {readDroppedFiles} from './droppedFiles'

function fileEntry(name:string) {
  return {isFile:true,isDirectory:false,name,file:(resolve:(file:File)=>void)=>resolve(new File([name],name))}
}

function folderEntry(name:string,batches:unknown[][]) {
  return {isFile:false,isDirectory:true,name,createReader:()=>{
    let page=0
    return {readEntries:(resolve:(entries:unknown[])=>void)=>resolve(batches[page++] ?? [])}
  }}
}

test('reads every directory batch and preserves empty directories and folder paths',async()=>{
  const drop={files:[],items:[{kind:'file',webkitGetAsEntry:()=>folderEntry('Local',[
    [fileEntry('first.txt'),folderEntry('Empty',[])],
    [folderEntry('Nested',[[fileEntry('last.txt')]])],
  ])}]} as unknown as DataTransfer
  const result=await readDroppedFiles(drop,'Inbox',new AbortController().signal)
  expect(result.sources.map(({file,folder})=>[file?.name,folder])).toEqual([
    [undefined,'Inbox/Local'],['first.txt','Inbox/Local'],[undefined,'Inbox/Local/Empty'],
    [undefined,'Inbox/Local/Nested'],['last.txt','Inbox/Local/Nested'],
  ])
  expect(result.skipped).toBe(0)
  expect(result.limited).toBe(false)
})

test('falls back to the original file list when the entries API is unavailable',async()=>{
  const file=new File(['test'],'plain.txt')
  const drop={files:[file],items:[]} as unknown as DataTransfer
  const result=await readDroppedFiles(drop,'Inbox',new AbortController().signal)
  expect(result.sources).toEqual([{file,folder:'Inbox',parents:false}])
})
