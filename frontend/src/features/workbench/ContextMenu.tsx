import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export interface MenuItem { label:string; action:()=>void; disabled?:boolean }
export interface Menu { x:number; y:number; label:string; items:MenuItem[]; trigger?:HTMLElement }

export function ContextMenu({menu,close}: {menu:Menu; close:()=>void}) {
  const target = useRef<HTMLDivElement>(null)
  const closeRef = useRef(close)
  useLayoutEffect(()=>{closeRef.current=close},[close])
  useLayoutEffect(()=>{
    const node = target.current!
    const {width,height} = node.getBoundingClientRect()
    node.style.left = Math.max(4,Math.min(menu.x,window.innerWidth-width-4))+'px'
    node.style.top = Math.max(4,Math.min(menu.y,window.innerHeight-height-4))+'px'
    node.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !node.contains(event.target)) closeRef.current()
    }
    window.addEventListener('pointerdown',outside,true)
    window.addEventListener('resize',closeRef.current)
    const onResize = closeRef.current
    return ()=>{
      window.removeEventListener('pointerdown',outside,true)
      window.removeEventListener('resize',onResize)
    }
  },[menu])
  return createPortal(<div className="workspace-menu" role="menu" aria-label={menu.label} ref={target} onKeyDown={event=>{
    const items = Array.from(target.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    const current = items.findIndex(item=>item===event.target)
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      close()
      menu.trigger?.focus()
      return
    }
    const index = {ArrowDown:(current+1)%items.length, ArrowUp:(current+items.length-1)%items.length, Home:0, End:items.length-1}[event.key]
    if (index !== undefined) {event.preventDefault();items[index]?.focus()}
  }}>
    {menu.items.map(item=><button key={item.label} type="button" role="menuitem" disabled={item.disabled} onClick={()=>{
      close()
      menu.trigger?.focus()
      item.action()
    }}>{item.label}</button>)}
  </div>,document.body)
}
