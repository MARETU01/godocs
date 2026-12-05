export const toolPages = ['documents', 'convert', 'pdf', 'ocr', 'tasks', 'settings'] as const
export type ToolPage = typeof toolPages[number]
export type Axis = 'horizontal' | 'vertical'

export type Tab =
  | { id: 'launcher'; kind: 'launcher'; href: '/'; pinned?: boolean }
  | { id: string; kind: 'document'; href: string; name?: string; format?: string; folder?:string; pinned?: boolean }
  | { id: ToolPage; kind: 'tool'; href: string; pinned?: boolean }

type Pane = { id: string; tabs: string[]; active?: string }
type Split = { id: string; axis: Axis; ratio: number; first: Layout; second: Layout }
export type Layout = Pane | Split
export type WorkbenchLayout = { root: Layout; tabs: Tab[]; focused: string }
type Rect = { x: number; y: number; width: number; height: number }
export type PositionedPane = Pane & { rect: Rect }
export type PositionedSplit = { id: string; axis: Axis; ratio: number; rect: Rect }

export const launcher: Tab = { id: 'launcher', kind: 'launcher', href: '/' }
const documentPath = /^\/(?:editor|office-editor)\/([a-f0-9]{32})$/
export const emptyLayout = (): WorkbenchLayout => ({root: {id:'main', tabs:[]}, tabs:[], focused:'main'})
const keys = ['op', 'document', 'highlight', 'folder', 'create', 'upload']

export function resolveTab(href: string): Tab | undefined {
  const [path, search] = href.split('?', 2)
  if (path === '/') return launcher
  const match = path?.match(documentPath)
  if (match?.[1]) return {id:match[1], kind:'document', href:path!}
  const page = toolPages.find(item => '/' + item === path)
  if (!page) return
  const params = new URLSearchParams(search)
  const filtered = new URLSearchParams()
  for (const key of keys) {
    const value = params.get(key)
    if (value && value.length <= 240) filtered.set(key,value)
  }
  return {id:page, kind:'tool', href:'/'+page+(filtered.size ? '?'+filtered.toString() : '')}
}

export function panes(node: Layout): Pane[] {
  return 'axis' in node ? [...panes(node.first), ...panes(node.second)] : [node]
}

export function positions(root: Layout) {
  const panels: PositionedPane[] = []
  const splitters: PositionedSplit[] = []
  function visit(node: Layout, rect: Rect) {
    if (!('axis' in node)) {panels.push({...node,rect});return}
    splitters.push({id:node.id,axis:node.axis,ratio:node.ratio,rect})
    const horizontal = node.axis === 'horizontal'
    const width = horizontal ? rect.width*node.ratio : rect.width
    const height = horizontal ? rect.height : rect.height*node.ratio
    visit(node.first,{...rect,width,height})
    visit(node.second,horizontal
      ? {...rect,x:rect.x+width,width:rect.width-width}
      : {...rect,y:rect.y+height,height:rect.height-height})
  }
  visit(root,{x:0,y:0,width:100,height:100})
  return {panels,splitters}
}

function change(node: Layout, id: string, update: (value: Layout) => Layout): Layout {
  if (node.id === id) return update(node)
  if (!('axis' in node)) return node
  return {...node,first:change(node.first,id,update),second:change(node.second,id,update)}
}

function changePane(root: Layout, id: string, update: (value: Pane) => Pane) {
  return change(root,id,value => 'axis' in value ? value : update(value))
}

export function activeTab(state: WorkbenchLayout) {
  const pane = panes(state.root).find(item => item.id === state.focused)
  return state.tabs.find(tab => tab.id === pane?.active)
}

export function openTab(state: WorkbenchLayout, tab: Tab): WorkbenchLayout {
  const panel = panes(state.root).find(pane => pane.tabs.includes(tab.id))
  const focused = panel?.id ?? state.focused
  if (focused===state.focused && panel?.active===tab.id && activeTab(state)?.href===tab.href) return state
  const tabs = panel ? state.tabs.map(item => item.id === tab.id && item.kind!=='launcher' ? {...item, href:tab.href} : item) : [...state.tabs,tab]
  const root = changePane(state.root,focused,pane => ({...pane,tabs:panel ? pane.tabs : [...pane.tabs,tab.id],active:tab.id}))
  return {tabs,root,focused}
}

function without(pane: Pane, ids: Set<string>): Pane {
  const tabs = pane.tabs.filter(id=>!ids.has(id))
  const previous = pane.active ? pane.tabs.indexOf(pane.active) : -1
  return {...pane,tabs,active:pane.active && !ids.has(pane.active) ? pane.active : tabs[Math.min(tabs.length-1,Math.max(0,previous))]}
}

export function closeTabs(state: WorkbenchLayout, ids: string[]): WorkbenchLayout {
  const removed = new Set(ids)
  const tabs = state.tabs.filter(tab=>!removed.has(tab.id))
  if (!tabs.length) return emptyLayout()
  let root = state.root
  for (const pane of panes(root)) {
    if (pane.tabs.some(id=>removed.has(id))) root = changePane(root,pane.id,p=>without(p,removed))
  }
  const remaining = panes(root)
  const focused = remaining.find(item=>item.id===state.focused && item.active)?.id ??
    remaining.find(item=>item.active)?.id ?? state.focused
  return {...state,tabs,root,focused}
}

export function dockTab(state: WorkbenchLayout, tab: string, pane: string, before?: string): WorkbenchLayout {
  const all = panes(state.root)
  const source = all.find(item=>item.tabs.includes(tab))
  if (!source || !all.some(item=>item.id===pane)) return state
  if (before === tab) return state
  const root = changePane(state.root,source.id,item=>without(item,new Set([tab])))
  return {...state,focused:pane,root:changePane(root,pane,item=>{
    const index = before ? item.tabs.indexOf(before) : -1
    const tabs = [...item.tabs]
    tabs.splice(index < 0 ? tabs.length : index,0,tab)
    return {...item,tabs,active:tab}
  })}
}

export function splitPane(state: WorkbenchLayout, pane: string, axis: Axis, side: 'first' | 'second', tab?: string): WorkbenchLayout {
  const all = panes(state.root)
  if (all.length >= 8 || !all.some(item=>item.id===pane)) return state
  const ids = new Set([...all.map(item=>item.id),...positions(state.root).splitters.map(item=>item.id)])
  let index = 1
  while (ids.has('pane'+index) || ids.has('split'+index)) index++
  const added = {id:'pane'+index,tabs:[]}
  const root = change(state.root,pane,item=>({id:'split'+index,axis,ratio:.5,
    first:side==='first' ? added : item,second:side==='first' ? item : added}))
  const result = {...state,root,focused:added.id}
  return tab ? dockTab(result,tab,added.id) : result
}

export function closePane(state: WorkbenchLayout, id: string): WorkbenchLayout {
  function remove(node: Layout): Layout | undefined {
    if (!('axis' in node)) return node.id === id && !node.tabs.length ? undefined : node
    const first = remove(node.first), second = remove(node.second)
    return first && second ? {...node,first,second} : first ?? second
  }
  const root = remove(state.root)
  if (!root) return emptyLayout()
  const remaining = panes(root)
  return {...state,root,focused:remaining.some(item=>item.id===state.focused) ? state.focused : remaining[0]!.id}
}

export function resizeSplit(state: WorkbenchLayout, id: string, ratio: number): WorkbenchLayout {
  return {...state,root:change(state.root,id,node=>'axis' in node ? {...node,ratio:Math.max(.18,Math.min(.82,ratio))} : node)}
}

export function restoreLayout(raw: string | null): WorkbenchLayout {
  if (!raw) return emptyLayout()
  try {
    const saved = JSON.parse(raw)
    if (saved.version !== 1 || !Array.isArray(saved.tabs)) return emptyLayout()
    const tabs = new Map<string, Tab>()
    for (const item of saved.tabs) {
      if (!item || typeof item.href !== 'string') continue
      const tab = resolveTab(item.href)
      if (!tab || tabs.has(tab.id)) continue
      const pinned = item.pinned === true
      tabs.set(tab.id,tab.kind === 'document' ? {...tab,pinned,
        name:typeof item.name === 'string' ? item.name.slice(0,180) : undefined,
        format:typeof item.format === 'string' ? item.format.slice(0,16) : undefined,
        folder:typeof item.folder === 'string' ? item.folder.slice(0,240) : undefined} : {...tab,pinned})
    }
    const placed = new Set<string>(), used = new Set<string>()
    function parse(node: unknown, depth = 0): Layout {
      if (!node || typeof node !== 'object' || !('id' in node) || typeof node.id !== 'string' ||
        !/^[a-z0-9-]{1,24}$/.test(node.id) || used.has(node.id) || depth > 8 || used.size >= 15) throw new Error('Invalid layout')
      used.add(node.id)
      if ('axis' in node) {
        if ((node.axis !== 'horizontal' && node.axis !== 'vertical') || !('first' in node) || !('second' in node) ||
          !('ratio' in node) || typeof node.ratio !== 'number' || !Number.isFinite(node.ratio)) throw new Error('Invalid split')
        return {id:node.id,axis:node.axis,ratio:Math.max(.18,Math.min(.82,node.ratio)),first:parse(node.first,depth+1),second:parse(node.second,depth+1)}
      }
      if (!('tabs' in node) || !Array.isArray(node.tabs)) throw new Error('Invalid pane')
      const ids: string[] = []
      for (const id of node.tabs) {
        if (typeof id !== 'string' || placed.has(id) || !tabs.has(id)) continue
        ids.push(id)
        placed.add(id)
      }
      const active = 'active' in node && typeof node.active === 'string' && ids.includes(node.active) ? node.active : ids[0]
      return {id:node.id,tabs:ids,active}
    }
    const root = parse(saved.root)
    const all = panes(root)
    const focused = all.find(item=>item.id===saved.focused)?.id ?? all[0]!.id
    return {root,focused,tabs:[...tabs.values()].filter(tab=>placed.has(tab.id))}
  } catch { return emptyLayout() }
}
