import type { Task } from '../../services/api'
import type { BrowserRun } from './run'
import { MAX_FILES, MAX_INPUT, MAX_TOTAL_INPUT, RUN_TIMEOUT } from './limits'

export interface BrowserTask extends Task {
  device: true
  progress?: number
  confidence?: number
  download?: string
  replay?: BrowserRun
  preview?: boolean
}

const historyKey = 'godocs.device.tasks.v1'
const closedKey = 'godocs.device.interrupted.v1'
const navigationKey = 'godocs.device.navigation.v1'
const errorCodes = new Set(['format','invalid','processing','limit','noText','localTimeout','revisionUnavailable','unavailable'])
const interrupted = (task: BrowserTask): BrowserTask => {
  const status = task.status === 'running' || task.status === 'queued' ? 'interrupted' : task.status
  return {...task, status, download:undefined}
}

function read(storage: Storage, key: string): BrowserTask[] {
  try {
    const list: unknown = JSON.parse(storage.getItem(key) ?? '[]')
    if (!Array.isArray(list)) return []
    return list.filter(item=>item && item.device === true && typeof item.id === 'string' &&
      item.id.startsWith('device-') && typeof item.operation === 'string' && Array.isArray(item.inputs)).slice(0,12)
  } catch { return [] }
}

export class BrowserJobs {
  private tasks: BrowserTask[]
  private listeners = new Set<() => void>()
  private running?: {id:string; controller:AbortController}
  private downloads = new Map<string,{url:string; blob:Blob; timer:number}>()
  private navigating = new Set<string>()

  constructor() {
    let list: BrowserTask[] = []
    try {
      const navigating = new Set(read(sessionStorage, navigationKey).map(task=>task.id))
      const prior = read(sessionStorage, historyKey).map(task=>
        navigating.has(task.id) && task.status === 'failed' ? {...task,status:'interrupted',error:undefined} : task,
      )
      const closed = read(localStorage, closedKey)
      list = [...prior,...closed.filter(entry=>!prior.some(task=>task.id===entry.id))].slice(0,12)
    } catch { /* storage may be disabled */ }
    this.tasks = list.map(interrupted)
  }

  snapshot = () => this.tasks
  resultBlob(id: string) { return this.downloads.get(id)?.blob }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private publish(tasks: BrowserTask[], persist = true) {
    this.tasks = tasks
    try { if (persist) sessionStorage.setItem(historyKey, JSON.stringify(tasks.map(task=>({...task,download:undefined})))) }
    catch { /* storage may be disabled */ }
    for (const listener of this.listeners) listener()
  }

  private update(id: string, change: Partial<BrowserTask>) {
    this.publish(this.tasks.map(task=>task.id===id ? {...task,...change,updated:new Date().toISOString()} : task), !('progress' in change) || 'status' in change)
  }

  private expend(id: string) {
    const result = this.downloads.get(id)
    if (!result) return
    window.clearTimeout(result.timer)
    URL.revokeObjectURL(result.url)
    this.downloads.delete(id)
    this.update(id,{download:undefined})
  }

  add(replay: BrowserRun, preview = false) {
    if (!replay.inputs.length || replay.inputs.length > MAX_FILES ||
        replay.inputs.some(input=>input.size < 0 || input.size > MAX_INPUT) ||
        replay.inputs.reduce((sum,input)=>sum+input.size,0)>MAX_TOTAL_INPUT) throw new Error('limit')
    const input = replay.inputs[0]!
    if (preview && replay.inputs.length===1) {
      const existing = this.tasks.find(task=>task.preview && task.operation===replay.request.operation &&
        task.replay?.request.providerId===replay.request.providerId && task.inputs.length===1 &&
        task.inputs[0]?.document===input.document && task.inputs[0]?.version===input.version &&
        (task.status==='queued' || task.status==='running' || task.status==='succeeded' && this.downloads.has(task.id)))
      if (existing) return existing.id
    }
    if (this.tasks.filter(t=>t.status==='queued'||t.status==='running').length >= 4) throw new Error('busy')
    const key = Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-')
    const id = 'device-' + key
    const date = new Date().toISOString()
    const task: BrowserTask = {
      id, operation:replay.request.operation, status:'queued',stage:'queued',device:true,
      created:date,updated:date,inputs:replay.inputs,replay,
      ...(preview ? {preview:true} : {}),
    }
    const running = this.tasks.filter(item=>item.status==='queued' || item.status==='running')
    const finished = this.tasks.filter(item=>!running.includes(item))
    const keep = [...running,...finished.slice(0,11-running.length)].sort((a,b)=>b.created.localeCompare(a.created))
    for (const old of finished.slice(11-running.length)) this.expend(old.id)
    this.publish([task,...keep])
    // Let callers navigate to the queued task before starting its engine.
    window.setTimeout(()=>this.next(),0)
    return id
  }

  cancel(id: string) {
    if (this.running?.id === id) this.running.controller.abort(new Error('cancelled'))
    else if (this.tasks.some(task=>task.id===id && task.status==='queued')) this.update(id,{status:'cancelled'})
  }

  retry(id: string) {
    const task = this.tasks.find(item=>item.id===id)
    if (!task?.replay || !['cancelled','interrupted','failed','succeeded'].includes(task.status) ||
        this.tasks.filter(t=>t.status==='queued'||t.status==='running').length >= 4) return
    this.expend(id)
    this.update(id,{status:'queued',stage:'queued',error:undefined,progress:undefined,confidence:undefined})
    this.next()
  }

  private next() {
    if (this.running) return
    const task = this.tasks.findLast(item=>item.status==='queued' && item.replay)
    if (!task?.replay) return
    const run = task.replay
    const {id} = task
    const controller = new AbortController()
    this.running = {id,controller}
    this.update(id,{status:'running',stage:'localReading'})
    const timeout = window.setTimeout(()=>controller.abort(new Error('localTimeout')),RUN_TIMEOUT)
    void import('./run').then(({runBrowser})=>runBrowser(run,controller.signal,(stage,progress,confidence)=>{
      if (controller.signal.aborted) return
      this.update(id,{stage,progress,...(confidence === undefined ? {} : {confidence})})
    })).then(result=>{
      controller.signal.throwIfAborted()
      if (this.downloads.size >= 2) this.expend(this.downloads.keys().next().value!)
      const url = URL.createObjectURL(result.blob)
      this.downloads.set(id,{url,blob:result.blob,timer:window.setTimeout(()=>this.expend(id),15*60*1000)})
      this.update(id,{status:'succeeded',stage:'done',download:url,name:result.name,size:result.blob.size,progress:undefined})
    }).catch((cause:unknown)=>{
      const reason: unknown = controller.signal.aborted ? controller.signal.reason : cause
      const code = reason instanceof Error ? reason.message : ''
      this.update(id,code==='cancelled' || code==='interrupted' ? {status:code} :
        {status:'failed',error:errorCodes.has(code)?code:'processing'})
    }).finally(()=>{
      window.clearTimeout(timeout)
      if (this.running?.id === id) this.running = undefined
      this.next()
    })
  }

  // WebKit can reject a navigation-aborted fetch before pagehide. Save only
  // the identity of active jobs ahead of that rejection. A cancelled browser
  // navigation leaves the live queue and its workers running.
  checkpoint = () => {
    const pending = this.tasks.filter(task=>task.status==='queued'||task.status==='running')
    this.navigating = new Set(pending.map(task=>task.id))
    try {
      sessionStorage.setItem(navigationKey,JSON.stringify(pending.map(
        ({id,operation})=>({id,operation,device:true,inputs:[]}),
      )))
    } catch { /* storage may be disabled */ }
  }

  leave = () => {
    const pending = this.tasks.filter(task=>task.status==='queued'||task.status==='running' ||
      task.status==='failed' && this.navigating.has(task.id))
    const pendingIds = new Set(pending.map(task=>task.id))
    if (pending.length) {
      try {
        const marker = pending.map(({id,operation,created,updated})=>({
          id,operation,created,updated,device:true,status:'interrupted',stage:'queued',inputs:[],
        }))
        const previous = read(localStorage,closedKey)
        localStorage.setItem(closedKey,JSON.stringify([...marker,...previous.filter(task=>!marker.some(item=>item.id===task.id))].slice(0,12)))
      } catch { /* storage may be disabled */ }
    }
    this.publish(this.tasks.map(task=>pendingIds.has(task.id) ? {...task,status:'interrupted',error:undefined} : task))
    this.running?.controller.abort(new Error('interrupted'))
    for (const id of this.downloads.keys()) this.expend(id)
  }
}
