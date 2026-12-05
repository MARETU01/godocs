import {ChevronDown, ChevronRight, Ellipsis, FilePlus2, FolderOpen, FolderPlus, Search, Upload} from 'lucide-react'
import {useEffect, useRef, useState, type KeyboardEvent, type MouseEvent} from 'react'
import {useTranslation} from 'react-i18next'
import {Alert, FileIcon, Loading} from '../../components/common'
import {useWorkspace} from '../../contexts/workspace'
import {documentURL, documents, errorCode, type Document, type Page} from '../../services/api'
import type {Menu, MenuItem} from './ContextMenu'

export type FileAction =
  | {kind:'create'|'folder'; folder:string; format?:string; pane?:string}
  | {kind:'rename'|'move'|'copy'|'delete'; doc:Document}

const pageSize = 60
export const folderPath = (doc:Document) => [doc.folder,doc.name].filter(Boolean).join('/')

function useListing(folder:string,query?:string) {
  const {revision} = useWorkspace()
  const [data,setData] = useState<Page<Document>>()
  const [error,setError] = useState<string>()
  const [busy,setBusy] = useState(false)
  const controller = useRef<AbortController | undefined>(undefined)
  const [retry,setRetry] = useState(0)

  useEffect(()=>{
    const control = new AbortController()
    controller.current = control
    setError(undefined)
    setBusy(false)
    if (query !== '') {
      void documents({folder,q:query,sort:'name',limit:pageSize},control.signal).then(result=>{
        if (!control.signal.aborted) setData(result)
      }).catch((cause:unknown)=>{if (!control.signal.aborted) setError(errorCode(cause))})
    }
    return ()=>control.abort()
  },[folder,query,revision,retry])

  async function more() {
    if (!data || busy || !controller.current) return
    const {signal} = controller.current
    setBusy(true)
    setError(undefined)
    try {
      const next = await documents({folder,q:query,sort:'name',limit:pageSize,offset:data.items.length},signal)
      if (!signal.aborted) {
        const existing = new Set(data.items.map(doc=>doc.id))
        setData({items:[...data.items,...next.items.filter(doc=>!existing.has(doc.id))],total:next.total})
      }
    } catch (cause) {if (!signal.aborted) setError(errorCode(cause))}
    finally {if (!signal.aborted) setBusy(false)}
  }

  return {data,error,busy,more,retry:()=>setRetry(value=>value+1)}
}

interface ExplorerProps {
  id:string;
  expanded: string[];
  selection?: string;
  search: boolean;
  toggle: (doc:Document)=>void;
  open: (doc:Document)=>void;
  action: (action:FileAction)=>void;
  upload: (folder:string)=>void;
  uploadFolder:(folder:string)=>void;
  dropFolder?:string;
  menu: (menu:Menu)=>void;
  fileManager: ()=>void;
}

export function Explorer(props:ExplorerProps) {
  const {t} = useTranslation()
  const [query,setQuery] = useState('')
  const [debounced,setDebounced] = useState('')
  useEffect(()=>{
    const timer = window.setTimeout(()=>setDebounced(query.trim()),220)
    return ()=>window.clearTimeout(timer)
  },[query])
  const rootMenu = (event:MouseEvent<HTMLButtonElement>)=>{
    const trigger = event.currentTarget
    const rect = trigger.getBoundingClientRect()
    props.menu({x:rect.left,y:rect.bottom,label:t('documents.actions'),trigger,
      items:[{label:t('upload.folders'),action:()=>props.uploadFolder('')},{label:t('workbench.fileManager'),action:props.fileManager}]})
  }
  return <aside id={props.id} className="workspace-explorer" aria-label={t(props.search ? 'workbench.search' : 'nav.documents')}>
    <header className="explorer-header">
      <h2>{t(props.search ? 'workbench.search' : 'nav.documents')}</h2>
      <button className="icon-button" title={t('documents.create')} aria-label={t('documents.create')} onClick={()=>props.action({kind:'create',folder:''})}><FilePlus2 size={16}/></button>
      <button className="icon-button" title={t('documents.newFolder')} aria-label={t('documents.newFolder')} onClick={()=>props.action({kind:'folder',folder:''})}><FolderPlus size={16}/></button>
      <button className="icon-button" title={t('upload.title')} aria-label={t('upload.title')} onClick={()=>props.upload('')}><Upload size={16}/></button>
      <button className="icon-button" aria-label={t('documents.actions')} onClick={rootMenu}><Ellipsis size={17}/></button>
    </header>
    {props.search ? <>
      <label className="explorer-search"><Search size={16}/><input autoFocus maxLength={80} aria-label={t('documents.search')} placeholder={t('documents.search')} value={query} onChange={event=>setQuery(event.target.value)}/></label>
      {debounced && <Directory key={debounced} folder="" query={debounced} level={1} {...props}/>}
    </> : <div className="explorer-tree" role="tree" aria-label={t('documents.location')} onKeyDown={treeKeys}>
      <Directory folder="" level={1} {...props}/>
    </div>}
  </aside>
}

function treeKeys(event:KeyboardEvent<HTMLDivElement>) {
  if (!(event.target instanceof HTMLElement) || !event.target.matches('[role=treeitem]')) return
  const current = event.target
  const nodes = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role=treeitem]'))
  const index = nodes.indexOf(current)
  let next: HTMLElement | undefined
  switch (event.key) {
    case 'ArrowUp': next=nodes[index-1];break
    case 'ArrowDown': next=nodes[index+1];break
    case 'Home': next=nodes[0];break
    case 'End': next=nodes.at(-1);break
    case 'ArrowRight':
      if (current.getAttribute('aria-expanded') === 'false') current.click()
      else if (current.getAttribute('aria-expanded') === 'true' && nodes[index+1]?.dataset.parent === current.dataset.id) next=nodes[index+1]
      break
    case 'ArrowLeft':
      if (current.getAttribute('aria-expanded') === 'true') current.click()
      else next=nodes.find(node=>node.dataset.id===current.dataset.parent)
      break
    default: return
  }
  event.preventDefault()
  next?.focus()
}

function Directory(props:ExplorerProps & {folder:string;level:number;parent?:string;query?:string}) {
  const {t} = useTranslation()
  const {data,error,busy,more,retry} = useListing(props.folder,props.query)
  return <>
    <Alert code={error}/>
    {error && <button className="plain" onClick={retry}>{t('retry')}</button>}
    {!data && !error && <Loading/>}
    {data && !data.items.length && <p className="explorer-empty muted">{t('documents.empty')}</p>}
    {data?.items.map(doc=><Entry key={doc.id} {...props} doc={doc}/>)}
    {data && data.items.length < data.total && <button className="plain explorer-more" disabled={busy} onClick={()=>{void more()}}>{t('workbench.loadMore')}</button>}
  </>
}

function Entry(props:ExplorerProps & {doc:Document;level:number;parent?:string;query?:string}) {
  const {t} = useTranslation()
  const {doc,level,parent,query} = props
  const directory = !doc.format
  const expanded = directory && !query && props.expanded.includes(doc.id)
  const activate = ()=>directory ? props.toggle(doc) : props.open(doc)

  function showMenu(trigger:HTMLElement,x:number,y:number) {
    const items:MenuItem[] = []
    if (directory) {
      const folder = folderPath(doc)
      items.push({label:t('documents.create'),action:()=>props.action({kind:'create',folder})},
        {label:t('documents.newFolder'),action:()=>props.action({kind:'folder',folder})},
        {label:t('upload.title'),action:()=>props.upload(folder)},
        {label:t('upload.folders'),action:()=>props.uploadFolder(folder)})
    } else items.push({label:t('workbench.open'),action:()=>props.open(doc)},
      {label:t('download'),action:()=>{const link=document.createElement('a');link.href=documentURL(doc.id);link.click()}})
    items.push({label:t('workbench.rename'),action:()=>props.action({kind:'rename',doc})},
      {label:t('workbench.move'),action:()=>props.action({kind:'move',doc})},
      {label:t('documents.copy'),action:()=>props.action({kind:'copy',doc})},
      {label:t('delete'),action:()=>props.action({kind:'delete',doc})})
    props.menu({x,y,label:doc.name,items,trigger})
  }

  return <>
    <div className="tree-entry" style={{paddingInlineStart:8+(level-1)*13}}
      data-drop-folder={directory ? folderPath(doc) : undefined} data-drop-id={directory ? doc.id : undefined}
      data-drop-active={directory && props.dropFolder===folderPath(doc)}>
      <button className="tree-node" type="button" role={query ? undefined : 'treeitem'} aria-level={query ? undefined : level} aria-label={doc.name}
        aria-expanded={directory && !query ? expanded : undefined} aria-selected={query ? undefined : props.selection===doc.id}
        aria-owns={expanded ? 'folder-'+doc.id : undefined}
        data-id={doc.id} data-parent={parent} title={folderPath(doc)} onClick={activate}
        onContextMenu={event=>{event.preventDefault();showMenu(event.currentTarget,event.clientX,event.clientY)}}
        onKeyDown={event=>{
          if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
          event.preventDefault()
          const rect = event.currentTarget.getBoundingClientRect()
          showMenu(event.currentTarget,rect.left,rect.bottom)
        }}>
        {!query && <span className="tree-chevron">{directory && (expanded ? <ChevronDown size={14}/> : <ChevronRight size={14}/>)}</span>}
        {expanded ? <FolderOpen size={16}/> : <FileIcon size={16} format={doc.format}/>}
        <span>{doc.name}</span>
        {query && doc.folder && <small title={doc.folder}>{doc.folder}</small>}
      </button>
      <button className="icon-button tree-more" aria-label={t('workbench.fileActions',{name:doc.name})} onClick={event=>{
        const rect = event.currentTarget.getBoundingClientRect()
        showMenu(event.currentTarget,rect.left,rect.bottom)
      }}><Ellipsis size={16}/></button>
    </div>
    {expanded && <div role="group" id={'folder-'+doc.id}><Directory {...props} folder={folderPath(doc)} parent={doc.id} level={level+1}/></div>}
  </>
}
