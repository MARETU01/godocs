export type UploadSource =
  | {file:File; folder:string; parents?:boolean}
  | {file?:undefined; folder:string}

const maxEntries = 10_000

export function pickedFile(file:File, folder:string): UploadSource {
  const parents = file.webkitRelativePath?.split('/').slice(0,-1) ?? []
  return {file,folder:[folder,...parents].filter(Boolean).join('/'),parents:parents.length>0}
}

export function hasDroppedFiles(data:DataTransfer) {
  return data.types.includes('Files')
}

export async function readDroppedFiles(data:DataTransfer, folder:string, signal:AbortSignal) {
  // Capture the entries and fallback files while the drop event can read them.
  const items = Array.from(data.items).filter(item=>item.kind==='file').map(item=>{
    const entry=item.webkitGetAsEntry?.()
    return {entry,file:entry ? null : item.getAsFile()}
  })
  const fallback = Array.from(data.files)
  const sources: UploadSource[] = []
  let skipped = 0
  let limited = false
  let visited = 0

  async function visit(entry:FileSystemEntry,parent:string) {
    signal.throwIfAborted()
    if (visited >= maxEntries) {limited=true;return}
    visited++
    try {
      if (entry.isDirectory) {
        const path = [parent,entry.name].filter(Boolean).join('/')
        if (path.split('/').length>16) {skipped++;return}
        sources.push({folder:path})
        const reader = (entry as FileSystemDirectoryEntry).createReader()
        while (!limited) {
          signal.throwIfAborted()
          const children = await new Promise<FileSystemEntry[]>((resolve,reject)=>reader.readEntries(resolve,reject))
          if (!children.length) break
          for (const child of children) {
            await visit(child,path)
            if (limited) break
          }
        }
      } else if (entry.isFile) {
        const file = await new Promise<File>((resolve,reject)=>(entry as FileSystemFileEntry).file(resolve,reject))
        sources.push({file,folder:parent,parents:parent!==folder})
      } else skipped++
    } catch (cause) {
      if (signal.aborted) throw cause
      skipped++
    }
  }

  if (!items.some(item=>item.entry) && fallback.length) {
    limited=fallback.length>maxEntries
    return {sources:fallback.slice(0,maxEntries).map(file=>pickedFile(file,folder)),skipped,limited}
  }
  for (const {entry,file} of items) {
    if (visited>=maxEntries) {limited=true;break}
    if (entry) await visit(entry,folder)
    else if (file) {sources.push(pickedFile(file,folder));visited++}
    else skipped++
    if (limited) break
  }
  signal.throwIfAborted()
  return {sources,skipped,limited}
}
