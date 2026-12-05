import {Activity, ArrowLeftRight, ChartNoAxesColumn, ClipboardList, FileStack, FolderTree, Languages, LogOut, PanelLeftClose, PanelLeftOpen, ScanText, Search, Settings2, Upload} from 'lucide-react'
import {lazy, Suspense, useEffect, useLayoutEffect, useRef, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {Link, Route, Routes, useLocation, useNavigate} from 'react-router'
import type {Theme} from '../../App'
import {CloseableDialog, Loading} from '../../components/common'
import {useWorkspace} from '../../contexts/workspace'
import {active, type Document} from '../../services/api'
import {ContextMenu,type Menu} from './ContextMenu'
import {Dock} from './Dock'
import {Explorer,folderPath,type FileAction} from './Explorer'
import {FileDialog} from './FileDialog'
import {Launcher} from './Launcher'
import {activeTab,closePane,closeTabs,dockTab,launcher,openTab,panes,resolveTab,resizeSplit,restoreLayout,splitPane,type Tab,type WorkbenchLayout} from './layout'
import {readPreference,writePreference,type SaveState} from './session'
import type {ChartSource} from './chartSource'
import {hasDroppedFiles} from './droppedFiles'
import './workbench.css'

const Documents = lazy(()=>import('../../pages/Documents'))
const Editor = lazy(()=>import('../../pages/Editor'))
const Tools = lazy(()=>import('../../pages/Tools'))
const Tasks = lazy(()=>import('../../pages/Tasks'))
const Settings = lazy(()=>import('../../pages/Settings'))
const ChartDetails = lazy(()=>import('./ChartDetails'))

const activities = [
  {href:'/convert',key:'convert',icon:ArrowLeftRight},
  {href:'/pdf',key:'pdf',icon:FileStack},
  {href:'/ocr',key:'ocr',icon:ScanText},
  {href:'/tasks',key:'tasks',icon:ClipboardList},
  {href:'/settings',key:'settings',icon:Settings2},
] as const
const narrowQuery = '(max-width: 720px)'
const minWidth = 170, maxWidth = 480
const clampWidth = (width:number) => Math.round(Math.min(maxWidth,Math.max(minWidth,width)))
const sidebarId = 'workbench-sidebar'
type SidebarPanel = 'files' | 'search' | 'charts'

function expandedFolders() {
  try {
    const ids:unknown = JSON.parse(readPreference('expanded') ?? '[]')
    return Array.isArray(ids) ? ids.filter((id):id is string=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)) : []
  } catch { return [] }
}

function sidebarPanel(value:string|null): SidebarPanel | undefined {
  return value==='files' || value==='search' || value==='charts' ? value : undefined
}

function desktopSidebar() {
  const saved = readPreference('sidebar')
  return {open:saved!=='hidden',panel:sidebarPanel(saved) ?? sidebarPanel(readPreference('sidebarPanel')) ?? 'files'}
}

function dropDestination(target:EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>('[data-drop-folder]') : null
}

export function Workbench({theme,setTheme,logout}: {theme:Theme;setTheme:(theme:Theme)=>void;logout?:()=>void}) {
  const {t,i18n} = useTranslation()
  const {caps,capError,tasks,deviceTasks,uploads,addFiles,addDropped,notice} = useWorkspace()
  const location = useLocation()
  const navigate = useNavigate()
  const href = (location.pathname==='/index.html' ? '/' : location.pathname) + location.search
  const [layout,setLayout] = useState(()=>{
    const restored = restoreLayout(readPreference('layout'))
    const incoming = resolveTab(href)
    if (!incoming || href==='/' && (restored.tabs.length || panes(restored.root).length>1)) return restored
    return openTab(restored,incoming)
  })
  const latest = useRef(layout)
  const firstRoute = useRef(true)
  const [statuses,setStatuses] = useState<Record<string,SaveState>>({})
  const liveStatus = useRef<Record<string,SaveState>>({})
  const [expanded,setExpanded] = useState(expandedFolders)
  const [width,setWidth] = useState(()=>clampWidth(Number(readPreference('width')) || 232))
  const [narrow,setNarrow] = useState(()=>window.matchMedia(narrowQuery).matches)
  const [sidebar,setSidebar] = useState(()=>{
    const saved=desktopSidebar()
    return {...saved,open:saved.open&&!narrow}
  })
  const side = sidebar.open ? sidebar.panel : null
  const [chartSource,setChartSource] = useState<{id:string;source:ChartSource}>()
  const [dropFolder,setDropFolder] = useState<string>()
  const [resizing,setResizing] = useState(false)
  const [menu,setMenu] = useState<Menu>()
  const [action,setAction] = useState<FileAction>()
  const [closing,setClosing] = useState<string[]>()
  const fileInput = useRef<HTMLInputElement>(null)
  const directoryInput = useRef<HTMLInputElement>(null)
  const uploadFolder = useRef('')

  const selected = activeTab(layout)
  const device = deviceTasks.find(item=>item.status==='running')
  const server = tasks.find(item=>item.status==='running')
  const upload = uploads.find(item=>item.status==='running')
  const working = deviceTasks.filter(active).length + tasks.filter(active).length + uploads.filter(item=>item.status==='running'||item.status==='queued').length
  const progress = device?.progress ?? (upload?.file && upload.file.size > 0 ? upload.loaded/upload.file.size : undefined)
  const stage = device?.stage ?? server?.stage
  const engineAvailable = Boolean(caps?.editorProvider?.available)

  function toggleSidebar(panel?:SidebarPanel) {
    setSidebar(current=>{
      const next=panel ?? current.panel
      return {panel:next,open:!current.open || next!==current.panel}
    })
  }

  function closeSidebarOnNarrowScreen() {
    if (narrow) setSidebar(current=>({...current,open:false}))
  }

  function apply(next:WorkbenchLayout,method?:'push'|'replace') {
    if (latest.current===next) return
    latest.current=next
    setLayout(next)
    const destination=activeTab(next)?.href ?? '/'
    if (method && destination!==href) void navigate(destination,{replace:method==='replace'})
  }

  // Links, history traversal and direct URLs all resolve to the same document identity.
  useLayoutEffect(()=>{
    const incoming=resolveTab(href)
    const state=latest.current
    if (firstRoute.current) {
      firstRoute.current=false
      const restored = activeTab(state)
      if (href==='/' && restored && restored.href!=='/') void navigate(restored.href,{replace:true})
      return
    }
    if (!incoming || incoming.href === (activeTab(state)?.href ?? '/')) return
    const existing = state.tabs.find(tab=>tab.id===incoming.id)
    const preserve = existing?.kind==='document' && existing.href.startsWith('/office-editor/') &&
      incoming.href.startsWith('/editor/') && isDirty(existing.id)
    const next = openTab(state,preserve ? existing : incoming)
    latest.current=next
    setLayout(next)
    if (preserve) void navigate(existing.href,{replace:true})
  },[href,navigate])

  useEffect(()=>{
    const media = window.matchMedia(narrowQuery)
    function adjust() {
      setNarrow(media.matches)
      if (media.matches) setSidebar(current=>({...current,open:false}))
      else setSidebar(desktopSidebar())
    }
    media.addEventListener('change',adjust)
    return ()=>media.removeEventListener('change',adjust)
  },[])
  useEffect(()=>writePreference('layout',JSON.stringify({...layout,version:1})),[layout])
  useEffect(()=>writePreference('expanded',JSON.stringify(expanded)),[expanded])
  useEffect(()=>writePreference('width',String(width)),[width])
  useEffect(()=>{
    if (!narrow) {
      writePreference('sidebar',side ?? 'hidden')
      writePreference('sidebarPanel',sidebar.panel)
    }
  },[side,sidebar.panel,narrow])
  useEffect(()=>{
    if (side!=='charts' || selected?.id!==chartSource?.id) setChartSource(undefined)
  },[side,selected?.id,chartSource?.id])

  useEffect(()=>{
    if (!Object.values(statuses).some(state=>state!=='saved')) return
    const protect = (event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=''}
    window.addEventListener('beforeunload',protect)
    return ()=>window.removeEventListener('beforeunload',protect)
  },[statuses])

  function reportStatus(id:string,status:SaveState) {
    if (liveStatus.current[id]===status || !latest.current.tabs.some(tab=>tab.id===id)) return
    const next = {...liveStatus.current,[id]:status}
    liveStatus.current=next
    setStatuses(next)
  }

  function isDirty(id:string) {
    const status = liveStatus.current[id]
    return status!==undefined && status!=='saved'
  }

  function select(tab:Tab,pane?:string) {
    const state=latest.current
    apply(openTab(pane ? {...state,focused:pane} : state,tab),'push')
  }

  function focus(pane:string) {
    if (latest.current.focused!==pane) apply({...latest.current,focused:pane},'replace')
  }

  function openPage(path:string,pane?:string,preserve=false) {
    const tab=resolveTab(path)
    if (!tab) return
    select(preserve ? latest.current.tabs.find(item=>item.id===tab.id) ?? tab : tab,pane)
    closeSidebarOnNarrowScreen()
  }

  function changeDocument(doc:Document,previous?:Document) {
    const before=latest.current
    if (previous && !previous.format) {
      const oldPath=folderPath(previous), newPath=folderPath(doc)
      if (oldPath!==newPath) apply({...before,tabs:before.tabs.map(item=>item.kind==='document' && item.folder &&
        (item.folder===oldPath || item.folder.startsWith(oldPath+'/')) ? {...item,folder:newPath+item.folder.slice(oldPath.length)} : item)})
      return
    }
    const tab=before.tabs.find(item=>item.id===doc.id)
    if (tab?.kind!=='document' || tab.name===doc.name && tab.format===doc.format && tab.folder===doc.folder) return
    apply({...before,tabs:before.tabs.map(item=>item.id===doc.id ? {...tab,name:doc.name,format:doc.format,folder:doc.folder} : item)})
  }

  function openDocument(doc:Document,pane?:string) {
    if (!doc.format) return
    const previous=latest.current.tabs.find(tab=>tab.id===doc.id)
    select(previous ?? {id:doc.id,kind:'document',href:'/editor/'+doc.id,name:doc.name,format:doc.format,folder:doc.folder},pane)
    changeDocument(doc)
    closeSidebarOnNarrowScreen()
  }

  function toggleFolder(doc:Document) {
    if (side==='search') {
      openPage('/documents?'+new URLSearchParams({folder:folderPath(doc)}).toString())
      return
    }
    setExpanded(all=>all.includes(doc.id) ? all.filter(id=>id!==doc.id) : [...all,doc.id])
  }

  function chooseUpload(folder:string, directory=false) {
    uploadFolder.current=folder
    const input=directory ? directoryInput : fileInput
    input.current?.click()
  }

  function remove(ids:string[],discard=false) {
    if (!ids.length) return
    const next={...liveStatus.current}
    for (const id of ids) {
      delete next[id]
      if (discard) try {localStorage.removeItem('godocs.draft.'+id)} catch { /* storage is optional */ }
    }
    liveStatus.current=next
    setStatuses(next)
    apply(closeTabs(latest.current,ids),'replace')
  }

  function requestClose(ids:string[]) {
    if (!ids.length) return
    if (ids.some(isDirty)) setClosing(ids)
    else remove(ids)
  }

  function tabLabel(tab:Tab) {
    if (tab.kind==='launcher') return t('workbench.launcher')
    if (tab.kind==='document') return tab.name ?? t('editor.title')
    return t(tab.id==='documents' ? 'workbench.fileManager' : 'nav.'+tab.id)
  }

  function matchingTabs(doc:Document) {
    const path=folderPath(doc)
    return latest.current.tabs.filter(tab=>tab.kind==='document' && (doc.format ? tab.id===doc.id : tab.folder===path || tab.folder?.startsWith(path+'/'))).map(tab=>tab.id)
  }

  function tabMenu(id:string,pane:string,trigger:HTMLElement,x:number,y:number) {
    const state=latest.current
    const tab=state.tabs.find(item=>item.id===id)
    if (!tab) return
    const others=state.tabs.filter(item=>item.id!==id && !item.pinned).map(item=>item.id)
    const all=state.tabs.filter(item=>!item.pinned).map(item=>item.id)
    const groups=panes(state.root)
    setMenu({trigger,x,y,label:tabLabel(tab),items:[
      {label:t(tab.pinned ? 'workbench.unpin' : 'workbench.pin'),action:()=>{
        const before=latest.current
        apply({...before,tabs:before.tabs.map(item=>item.id===id ? {...item,pinned:!item.pinned} : item)})
      }},
      {label:t('workbench.splitRight'),disabled:groups.length>=8,action:()=>apply(splitPane(latest.current,pane,'horizontal','second',id),'replace')},
      {label:t('workbench.splitBelow'),disabled:groups.length>=8,action:()=>apply(splitPane(latest.current,pane,'vertical','second',id),'replace')},
      ...groups.flatMap((group,index)=>group.id===pane ? [] : [{
        label:t('workbench.moveToPane',{count:index+1}),action:()=>apply(dockTab(latest.current,id,group.id),'replace'),
      }]),
      {label:t('close'),action:()=>requestClose([id])},
      {label:t('workbench.closeOthers'),disabled:!others.length,action:()=>requestClose(others)},
      {label:t('workbench.closeAll'),disabled:!all.length,action:()=>requestClose(all)},
    ]})
  }

  function paneMenu(pane:string,trigger:HTMLElement) {
    const state=latest.current
    const groups=panes(state.root)
    const current=groups.find(item=>item.id===pane)!
    const rect=trigger.getBoundingClientRect()
    setMenu({trigger,x:rect.left,y:rect.bottom,label:t('workbench.paneActions'),items:[
      {label:t('workbench.splitRight'),disabled:groups.length>=8,action:()=>apply(splitPane(latest.current,pane,'horizontal','second'),'replace')},
      {label:t('workbench.splitBelow'),disabled:groups.length>=8,action:()=>apply(splitPane(latest.current,pane,'vertical','second'),'replace')},
      {label:t('workbench.closePane'),disabled:groups.length===1 || current.tabs.length>0,action:()=>apply(closePane(latest.current,pane),'replace')},
      {label:t('workbench.closeAll'),disabled:!state.tabs.some(tab=>!tab.pinned),action:()=>requestClose(state.tabs.filter(tab=>!tab.pinned).map(tab=>tab.id))},
    ]})
  }

  function launchIn(pane:string) {
    const state=latest.current
    apply(state.tabs.some(tab=>tab.id==='launcher') ? dockTab(state,'launcher',pane) : openTab({...state,focused:pane},launcher),'push')
  }

  function launchContent(pane:string,visible=true) {
    return <Launcher visible={visible} create={format=>setAction({kind:'create',folder:'',format,pane})} upload={()=>chooseUpload('')}
      showFiles={()=>{focus(pane);setSidebar({panel:'files',open:true})}} open={doc=>openDocument(doc,pane)} tool={path=>openPage(path,pane)}/>
  }

  function renderTab(tab:Tab,visible:boolean,focused:boolean) {
    if (tab.kind==='launcher') return launchContent(panes(layout.root).find(pane=>pane.tabs.includes(tab.id))!.id,visible)
    if (tab.kind==='document') return <Editor id={tab.id} name={tab.name} office={tab.href.startsWith('/office-editor/')} visible={visible} focused={focused}
      onDocument={changeDocument} onStatus={reportStatus}
      onCharts={side==='charts' && focused ? source=>setChartSource({id:tab.id,source}) : undefined}/>
    return <Routes location={tab.href}>
      <Route path="/documents" element={<Documents onChanged={changeDocument} canDelete={id=>!isDirty(id)} onDelete={id=>remove([id],true)}/>}/>
      <Route path="/convert" element={<Tools mode="convert"/>}/>
      <Route path="/pdf" element={<Tools mode="pdf"/>}/>
      <Route path="/ocr" element={<Tools mode="ocr"/>}/>
      <Route path="/tasks" element={<Tasks/>}/>
      <Route path="/settings" element={<Settings theme={theme} setTheme={setTheme}/>}/>
    </Routes>
  }

  const hasSide=side!==null
  const sidebarLabel=t(hasSide ? 'workbench.closeSidebar' : 'workbench.expandSidebar')
  const status=selected?.kind==='document' ? statuses[selected.id] : undefined
  const closingBusy=closing?.some(id=>statuses[id]==='saving')
  return <div className={'workspace-shell'+(hasSide ? ' workspace-with-side' : '')+(resizing ? ' workspace-resizing' : '')}
    style={{'--explorer-width':width+'px'} as React.CSSProperties}
    onDragOver={event=>{
      if (!hasDroppedFiles(event.dataTransfer)) return
      event.preventDefault()
      event.dataTransfer.dropEffect='copy'
      setDropFolder(dropDestination(event.target)?.dataset.dropFolder ?? '')
    }}
    onDragLeave={event=>{
      const edge=event.currentTarget.getBoundingClientRect()
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) &&
        (event.clientX<=edge.left || event.clientX>=edge.right || event.clientY<=edge.top || event.clientY>=edge.bottom)) setDropFolder(undefined)
    }}
    onDropCapture={()=>setDropFolder(undefined)}
    onDrop={event=>{
      if (!hasDroppedFiles(event.dataTransfer)) return
      event.preventDefault()
      const target=dropDestination(event.target)
      const id=target?.dataset.dropId
      if (id) setExpanded(ids=>ids.includes(id) ? ids : [...ids,id])
      addDropped(event.dataTransfer,target?.dataset.dropFolder ?? '')
    }}
    onKeyDown={event=>{
      if (event.defaultPrevented || event.nativeEvent.isComposing || !(event.ctrlKey || event.metaKey) || !event.altKey) return
      if (event.key.toLowerCase()==='n') {event.preventDefault();launchIn(layout.focused)}
      if (event.key.toLowerCase()==='w' && selected) {event.preventDefault();requestClose([selected.id])}
    }}>
    <header className="workspace-header">
      <button className="workspace-brand" onClick={()=>launchIn(layout.focused)}><span><FolderTree size={17}/></span>{t('brand')}</button>
      <div className="workspace-header-actions">
        <button className="icon-button" aria-label={t('settings.switchLanguage')} title={t('settings.switchLanguage')}
          onClick={()=>{void i18n.changeLanguage(i18n.language==='en' ? 'zh-CN' : 'en')}}><Languages size={17}/></button>
        {logout && <button className="icon-button" aria-label={t('auth.logout')} title={t('auth.logout')} onClick={()=>{
          if (Object.values(liveStatus.current).some(value=>value==='saving')) return
          if (!layout.tabs.some(tab=>isDirty(tab.id)) || window.confirm(t('editor.leave'))) logout()
        }}><LogOut size={17}/></button>}
      </div>
    </header>
    <nav className="activity-bar" aria-label={t('nav.workspace')}>
      <button type="button" className="icon-button sidebar-toggle" aria-label={sidebarLabel} title={sidebarLabel}
        aria-expanded={hasSide} aria-controls={hasSide ? sidebarId : undefined} onClick={()=>toggleSidebar()}>
        {hasSide ? <PanelLeftClose size={19}/> : <PanelLeftOpen size={19}/>}
      </button>
      <button className="icon-button activity-item" aria-label={t('nav.documents')} title={t('nav.documents')} aria-pressed={side==='files'}
        onClick={()=>toggleSidebar('files')}><FolderTree size={20}/></button>
      <button className="icon-button activity-item" aria-label={t('workbench.search')} title={t('workbench.search')} aria-pressed={side==='search'}
        onClick={()=>toggleSidebar('search')}><Search size={20}/></button>
      <button className="icon-button activity-item" aria-label={t('workbench.charts')} title={t('workbench.charts')} aria-expanded={side==='charts'}
        aria-controls={side==='charts' ? sidebarId : undefined} onClick={()=>toggleSidebar('charts')}><ChartNoAxesColumn size={20}/></button>
      {activities.map(item=><Link key={item.key} className="icon-button activity-item" to={item.href} aria-current={selected?.id===item.key ? 'page' : undefined}
        aria-label={t('nav.'+item.key)} title={t('nav.'+item.key)} onClick={event=>{
          if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
          event.preventDefault()
          openPage(item.href,undefined,true)
        }}>
        <item.icon size={20}/>{item.key==='tasks' && working>0 && <span className="activity-count">{working}</span>}
      </Link>)}
    </nav>
    {side && <>
      {side==='charts' ? <Suspense fallback={<aside id={sidebarId} className="workspace-explorer"><Loading/></aside>}>
        <ChartDetails id={sidebarId} key={selected?.id} name={selected?.kind==='document' ? selected.name : undefined}
          source={chartSource && chartSource.id===selected?.id ? chartSource.source : undefined}
          supported={selected?.kind==='document' && (selected.format==='md'||selected.format==='csv')}/>
      </Suspense> : <Explorer id={sidebarId} expanded={expanded} selection={selected?.kind==='document' ? selected.id : undefined}
        search={side==='search'} toggle={toggleFolder} open={openDocument} action={setAction}
        upload={chooseUpload} uploadFolder={folder=>chooseUpload(folder,true)} dropFolder={dropFolder} menu={setMenu} fileManager={()=>openPage('/documents')}/>}
      {!narrow && <div role="separator" tabIndex={0} className="explorer-divider" aria-label={t('workbench.resizeExplorer')} aria-orientation="vertical"
        aria-valuemin={minWidth} aria-valuemax={maxWidth} aria-valuenow={width}
        onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);setResizing(true)}}
        onPointerMove={event=>{if (event.currentTarget.hasPointerCapture(event.pointerId)) setWidth(clampWidth(event.clientX-44))}}
        onLostPointerCapture={()=>setResizing(false)}
        onKeyDown={event=>{
          if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return
          event.preventDefault()
          setWidth(value=>clampWidth(value+(event.key==='ArrowLeft' ? -16 : 16)))
        }}/>}
    </>}
    <Dock state={layout} narrow={narrow} statuses={statuses} label={tabLabel} focus={focus}
      render={(tab,visible,focused)=><Suspense fallback={<Loading/>}>{renderTab(tab,visible,focused)}</Suspense>} blank={launchContent}
      activate={id=>{const tab=latest.current.tabs.find(item=>item.id===id);if (tab) select(tab)}} add={launchIn} close={id=>requestClose([id])}
      move={(id,pane,before)=>apply(dockTab(latest.current,id,pane,before),'replace')}
      split={(pane,axis,position,id)=>apply(splitPane(latest.current,pane,axis,position,id),'replace')}
      resize={(id,ratio)=>apply(resizeSplit(latest.current,id,ratio))}
      menu={tabMenu} paneMenu={paneMenu}/>
    <footer className="workspace-status">
      <span className="status-save" aria-live="polite"><i data-state={status ?? 'idle'}/>{t('workbench.save.'+(status ?? 'idle'))}</span>
      <button className="plain status-tasks" onClick={()=>openPage('/tasks',undefined,true)}><Activity size={14}/><span>{t(working ? 'shell.active' : 'shell.idle',{count:working})}</span>
        {stage && <span className="status-stage">{t('stage.'+stage)}</span>}
        {progress!==undefined && <progress aria-label={t('workbench.taskProgress')} max={1} value={progress}/>}
      </button>
      <button className="plain status-engine" onClick={()=>openPage('/settings',undefined,true)}><i data-state={engineAvailable ? 'saved' : 'idle'}/>
        <span>{t(capError && !caps ? 'workbench.engineOffline' : !caps ? 'workbench.engineChecking' : engineAvailable ? 'workbench.engineReady' : 'workbench.engineLimited')}</span>
      </button>
    </footer>
    {dropFolder!==undefined && <div className="workspace-drop-hint" role="status"><Upload size={16}/>
      {t(dropFolder ? 'upload.dropInFolder' : 'upload.dropInWorkspace',{folder:dropFolder})}</div>}
    {[false,true].map(directory=><input key={String(directory)} ref={directory ? node=>{directoryInput.current=node;node?.setAttribute('webkitdirectory','')} : fileInput}
      type="file" multiple hidden aria-label={t(directory ? 'upload.folders' : 'upload.browse')} onChange={event=>{
        const files=Array.from(event.target.files ?? [])
        if (files.length) {addFiles(files,uploadFolder.current);notice('toast.queued')}
        event.target.value=''
      }}/>)}
    {menu && <ContextMenu menu={menu} close={()=>setMenu(undefined)}/>}
    {action && <FileDialog action={action} close={()=>setAction(undefined)}
      save={(doc,open,pane)=>{changeDocument(doc,'doc' in action && (action.kind==='rename'||action.kind==='move') ? action.doc : undefined);if (open) openDocument(doc,pane)}}
      remove={doc=>{
        remove(matchingTabs(doc),true)
        if (!doc.format) setExpanded(all=>all.filter(id=>id!==doc.id))
      }} canDelete={doc=>!matchingTabs(doc).some(isDirty)}/>}
    {closing && <CloseableDialog title={t('workbench.closeUnsaved')} close={()=>setClosing(undefined)}>
      <div className="field-stack">
        <p>{t(closingBusy ? 'workbench.waitForSave' : 'workbench.discardChanges')}</p>
        <ul className="workspace-close-list">{closing.filter(isDirty).map(id=>{
          const tab = layout.tabs.find(item=>item.id===id)
          return tab && <li key={id}>{tabLabel(tab)}</li>
        })}</ul>
        <div className="dialog-buttons">
          <button onClick={()=>setClosing(undefined)}>{t('cancel')}</button>
          <button className="danger" disabled={closingBusy} onClick={()=>{if (!closing.some(id=>liveStatus.current[id]==='saving')) {remove(closing,true);setClosing(undefined)}}}>{t('workbench.discardClose')}</button>
        </div>
      </div>
    </CloseableDialog>}
  </div>
}
