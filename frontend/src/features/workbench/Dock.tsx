import {Ellipsis, FolderOpen, Pin, Plus, X} from 'lucide-react'
import {useEffect, useEffectEvent, useState, type CSSProperties, type DragEvent, type ReactNode} from 'react'
import {useTranslation} from 'react-i18next'
import {FileIcon} from '../../components/common'
import {positions, type Axis, type PositionedPane, type Tab, type WorkbenchLayout} from './layout'
import type {SaveState} from './session'

type Edge = 'left' | 'right' | 'top' | 'bottom'
const edges: Edge[] = ['left','right','top','bottom']
const tabType = 'application/x-godocs-tab'
const position = ({x,y,width,height}:PositionedPane['rect']):CSSProperties =>
  ({left:x+'%',top:y+'%',width:width+'%',height:height+'%'})

interface DockProps {
  state: WorkbenchLayout;
  narrow: boolean;
  statuses: Record<string,SaveState>;
  label:(tab:Tab)=>string;
  render:(tab:Tab,visible:boolean,focused:boolean)=>ReactNode;
  blank:(pane:string)=>ReactNode;
  focus:(pane:string)=>void;
  activate:(tab:string)=>void;
  add:(pane:string)=>void;
  menu:(id:string,pane:string,trigger:HTMLElement,x:number,y:number)=>void;
  paneMenu:(pane:string,trigger:HTMLElement)=>void;
  close:(id:string)=>void;
  move:(id:string,pane:string,before?:string)=>void;
  split:(pane:string,axis:Axis,side:'first'|'second',id?:string)=>void;
  resize:(id:string,ratio:number)=>void;
}

export function Dock(props:DockProps) {
  const {t} = useTranslation()
  const {state,narrow} = props
  const {panels,splitters} = positions(state.root)
  const visiblePanels = narrow ? panels.filter(pane=>pane.id===state.focused).map(pane=>({...pane,rect:{x:0,y:0,width:100,height:100}})) : panels
  const visible = new Set(visiblePanels.flatMap(pane=>pane.active ? [pane.active] : []))
  const [visited,setVisited] = useState(()=>new Set(visible))
  const [dragged,setDragged] = useState<string>()
  const [resizing,setResizing] = useState(false)
  const focusFrame = useEffectEvent(()=>{
    const frame = document.activeElement
    if (!(frame instanceof HTMLIFrameElement)) return
    const panel = frame.closest<HTMLElement>('[data-workspace-panel][data-visible=true]')
    const id = panel?.dataset.workspacePanel
    if (id) props.focus(id)
  })
  useEffect(()=>{
    let pending = 0
    const blur = ()=>{pending=window.requestAnimationFrame(focusFrame)}
    window.addEventListener('blur',blur)
    return ()=>{window.removeEventListener('blur',blur);window.cancelAnimationFrame(pending)}
  },[])
  useEffect(()=>{
    const shown = new Set(positions(state.root).panels.filter(pane=>!narrow || pane.id===state.focused).flatMap(pane=>pane.active ? [pane.active] : []))
    setVisited(previous=>{
      const next = new Set(state.tabs.filter(tab=>previous.has(tab.id) || shown.has(tab.id)).map(tab=>tab.id))
      return next.size===previous.size && [...next].every(id=>previous.has(id)) ? previous : next
    })
  },[state,narrow])

  function drop(event:DragEvent,pane:string,before?:string,edge?:Edge) {
    if (!dragged) return
    event.preventDefault()
    event.stopPropagation()
    const id = event.dataTransfer.getData(tabType)
    setDragged(undefined)
    if (!id || id!==dragged) return
    if (!edge) props.move(id,pane,before)
    else props.split(pane,edge==='left'||edge==='right' ? 'horizontal' : 'vertical',edge==='left'||edge==='top' ? 'first' : 'second',id)
  }

  return <main className={'workspace-dock'+(resizing ? ' workspace-resizing' : '')} aria-label={t('nav.workspace')}>
    {narrow && panels.length>1 && <select className="workspace-pane-select" aria-label={t('workbench.panes')} value={state.focused} onChange={event=>props.focus(event.target.value)}>
      {panels.map((pane,index)=>{
        const tab = state.tabs.find(item=>item.id===pane.active)
        return <option key={pane.id} value={pane.id}>{t('workbench.pane',{count:index+1})} · {tab ? props.label(tab) : t('workbench.launcher')}</option>
      })}
    </select>}
    <div className="dock-surface">
      {visiblePanels.map((pane,index)=><section key={pane.id} className="dock-pane" style={position(pane.rect)}
        data-pane={pane.id} data-focused={pane.id===state.focused}>
        <header className="dock-header">
          <div className="dock-tabs" role="tablist" aria-label={t('workbench.pane',{count:index+1})}
            onDragOver={event=>{if (dragged) event.preventDefault()}} onDrop={event=>drop(event,pane.id)}>
            {pane.tabs.map((id,tabIndex)=>{
              const tab = state.tabs.find(item=>item.id===id)!
              const title = props.label(tab)
              const status = props.statuses[id]
              const active = pane.active===id
              function showMenu(trigger:HTMLElement,x:number,y:number) {props.menu(id,pane.id,trigger,x,y)}
              return <div className="dock-tab" key={id} data-active={active} data-dragged={dragged===id}
                draggable={!narrow} onDragStart={event=>{
                  event.dataTransfer.effectAllowed='move'
                  event.dataTransfer.setData(tabType,id)
                  setDragged(id)
                }} onDragEnd={()=>setDragged(undefined)} onDragOver={event=>{if(dragged) event.preventDefault()}}
                onDrop={event=>{
                  const rect = event.currentTarget.getBoundingClientRect()
                  drop(event,pane.id,event.clientX<rect.left+rect.width/2 ? id : pane.tabs[tabIndex+1])
                }} onContextMenu={event=>{
                  event.preventDefault()
                  showMenu(event.currentTarget.querySelector('button')!,event.clientX,event.clientY)
                }} onAuxClick={event=>{if (event.button===1) props.close(id)}}>
                <button id={'tab-'+id} type="button" role="tab" aria-selected={active} aria-controls={'panel-'+id} aria-label={title}
                  tabIndex={active ? 0 : -1} title={title} onClick={()=>props.activate(id)} onKeyDown={event=>{
                    const key = event.key
                    if (key==='ContextMenu' || event.shiftKey && key==='F10') {
                      const rect = event.currentTarget.getBoundingClientRect()
                      showMenu(event.currentTarget,rect.left,rect.bottom)
                    } else if (key==='Delete') props.close(id)
                    else {
                      const count = pane.tabs.length
                      const next = {ArrowLeft:(tabIndex+count-1)%count,ArrowRight:(tabIndex+1)%count,Home:0,End:count-1}[key]
                      if (next===undefined) return
                      const nextId = pane.tabs[next]!
                      props.activate(nextId)
                      document.getElementById('tab-'+nextId)?.focus()
                    }
                    event.preventDefault()
                  }}>
                  {tab.pinned ? <Pin size={13}/> : tab.kind==='document' ? <FileIcon size={15} format={tab.format}/> : <FolderOpen size={15}/>}
                  <span>{title}</span>
                  {status && status!=='saved' && <span className="dock-dirty" aria-label={t('workbench.save.'+status)}/>}
                </button>
                {!tab.pinned && <button className="icon-button dock-close" aria-label={t('workbench.closeTab',{name:title})} title={t('workbench.closeTab',{name:title})}
                  tabIndex={active ? 0 : -1} onClick={()=>props.close(id)}><X size={14}/></button>}
              </div>
            })}
          </div>
          <button className="icon-button dock-action" title={t('workbench.launcher')} aria-label={t('workbench.launcher')} onClick={()=>props.add(pane.id)}><Plus size={17}/></button>
          <button className="icon-button dock-action" title={t('workbench.paneActions')} aria-label={t('workbench.paneActions')} onClick={event=>props.paneMenu(pane.id,event.currentTarget)}><Ellipsis size={17}/></button>
        </header>
        {!pane.active && <div className="dock-blank" onPointerDown={()=>props.focus(pane.id)} onFocusCapture={()=>props.focus(pane.id)}>{props.blank(pane.id)}</div>}
      </section>)}
      {state.tabs.map(tab=>{
        const fallback = panels.find(pane=>pane.tabs.includes(tab.id))!
        const pane = visiblePanels.find(item=>item.id===fallback.id) ?? fallback
        const shown = visible.has(tab.id)
        return <div key={tab.id} id={'panel-'+tab.id} role="tabpanel" aria-labelledby={'tab-'+tab.id} aria-hidden={!shown} inert={!shown}
          data-workspace-panel={pane.id} className="dock-panel" data-visible={shown} style={position(pane.rect)}
          onPointerDownCapture={()=>props.focus(pane.id)} onFocusCapture={()=>props.focus(pane.id)}>
          <div className={'dock-content '+(tab.kind==='document' ? 'dock-document' : 'dock-page')}>
            {(visited.has(tab.id)||shown) && props.render(tab,shown,shown&&pane.id===state.focused)}
          </div>
        </div>
      })}
      {!narrow && splitters.map(({id,axis,ratio,rect})=>{
        const horizontal=axis==='horizontal'
        const style = horizontal ? {left:(rect.x+rect.width*ratio)+'%',top:rect.y+'%',height:rect.height+'%'} :
          {left:rect.x+'%',top:(rect.y+rect.height*ratio)+'%',width:rect.width+'%'}
        return <div key={id} role="separator" tabIndex={0} aria-label={t('workbench.resizePane')} aria-valuemin={18} aria-valuemax={82} aria-valuenow={Math.round(ratio*100)}
          aria-orientation={horizontal ? 'vertical' : 'horizontal'} className="dock-splitter" data-axis={axis} style={style}
          onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);setResizing(true)}}
          onLostPointerCapture={()=>setResizing(false)}
          onPointerMove={event=>{
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
            const box=event.currentTarget.parentElement!.getBoundingClientRect()
            const next=horizontal ? ((event.clientX-box.left)/box.width*100-rect.x)/rect.width :
              ((event.clientY-box.top)/box.height*100-rect.y)/rect.height
            props.resize(id,next)
          }}
          onKeyDown={event=>{
            const previous=horizontal ? 'ArrowLeft' : 'ArrowUp'
            const next=horizontal ? 'ArrowRight' : 'ArrowDown'
            if (event.key!==previous && event.key!==next) return
            event.preventDefault()
            props.resize(id,ratio+(event.key===previous ? -.05 : .05))
          }}/>
      })}
      {dragged && visiblePanels.map(pane=><div className="dock-drop" key={pane.id} style={position(pane.rect)}>
        <div className="dock-drop-body">
          {[...edges,'center' as const].map(edge=><div key={edge} data-dock-edge={edge} onDragOver={event=>{event.preventDefault();event.dataTransfer.dropEffect='move'}}
            onDrop={event=>drop(event,pane.id,undefined,edge==='center' ? undefined : edge)}/>)}
        </div>
      </div>)}
    </div>
  </main>
}
