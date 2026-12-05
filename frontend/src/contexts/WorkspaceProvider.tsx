import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { active, base, ensureUploadFolder, errorCode, http, uploadFile } from '../services/api'
import type { Capabilities, Page, Task } from '../services/api'
import { WorkspaceContext } from './workspace'
import type { UploadItem } from './workspace'
import { BrowserJobs } from '../features/processing/jobs'
import { detectProviders, mergeProviders, strategies } from '../features/processing/providers'
import type { Strategy } from '../features/processing/providers'
import {pickedFile, readDroppedFiles, type UploadSource} from '../features/workbench/droppedFiles'

function initialStrategy(): Strategy {
  try {
    const preferred = localStorage.getItem('godocs.engine.strategy')
    if (preferred && strategies.includes(preferred as Strategy)) return preferred as Strategy
  } catch { /* storage is optional */ }
  return 'builtin'
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [serverCaps, setCaps] = useState<Capabilities>()
  const [detected, setDetected] = useState<Awaited<ReturnType<typeof detectProviders>>>()
  const [deviceJobs] = useState(() => new BrowserJobs())
  const deviceTasks = useSyncExternalStore(deviceJobs.subscribe,deviceJobs.snapshot)
  const [strategy,setPreference] = useState(initialStrategy)
  const caps = useMemo(()=>serverCaps ? mergeProviders(serverCaps,detected) : undefined,[serverCaps,detected])
  const [capError, setCapError] = useState<string>()
  const [taskError, setTaskError] = useState<string>()
  const [tasks, setTasks] = useState<Task[]>([])
  const [uploads, setUploads] = useState<UploadItem[]>([])
  const [revision, setRevision] = useState(0)
  const [toast, setToast] = useState<{key: string; time: number}>()
  const [tick, setTick] = useState(0)
  const seq = useRef(0)
  const controls = useRef(new Map<number, AbortController>())
  const dropScans = useRef(new Set<AbortController>())
  const streams = useRef(new Map<string, EventSource>())
  const changed = () => setRevision(x => x + 1)
  const notice = (key: string) => setToast({key, time: Date.now()})
  const refreshTasks = () => setTick(x => x + 1)

  function setStrategy(value: Strategy) {
    setPreference(value)
    try { localStorage.setItem('godocs.engine.strategy',value) } catch { /* storage is optional */ }
  }

  useEffect(() => {
    const controller = new AbortController()
    void detectProviders(AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])).then(state=>{
      if (!controller.signal.aborted) setDetected(state)
    })
    window.addEventListener('beforeunload',deviceJobs.checkpoint)
    window.addEventListener('pagehide',deviceJobs.leave)
    return () => {
      controller.abort()
      window.removeEventListener('beforeunload',deviceJobs.checkpoint)
      window.removeEventListener('pagehide',deviceJobs.leave)
      deviceJobs.leave()
    }
  },[deviceJobs])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const { data } = await http.get<Capabilities>('/capabilities', { signal: controller.signal })
        setCaps(data)
        setCapError(undefined)
      } catch (error) {
        if (!controller.signal.aborted) setCapError(errorCode(error))
      }
    }
    void load()
    const interval = window.setInterval(() => { void load() }, 30000)
    return () => { controller.abort(); window.clearInterval(interval) }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let working = false
    async function load() {
      if (working) return
      working = true
      try {
        const { data } = await http.get<Page<Task>>('/tasks', { signal: controller.signal, params: { limit: 100 } })
        setTasks(old => data.items.map(task => {
          const live = old.find(item => item.id === task.id)
          return live && live.updated > task.updated ? live : task
        }))
        setTaskError(undefined)
      } catch (error) {
        if (!controller.signal.aborted) setTaskError(errorCode(error))
      } finally { working = false }
    }
    void load()
    const interval = window.setInterval(() => { void load() }, 4500)
    return () => { controller.abort(); window.clearInterval(interval) }
  }, [tick])

  useEffect(() => {
    const observed = tasks.filter(active).slice(0, 6)
    for (const [id, stream] of streams.current) {
      if (!observed.some(task => task.id === id)) { stream.close(); streams.current.delete(id) }
    }
    for (const task of observed) {
      if (streams.current.has(task.id)) continue
      const stream = new EventSource(base + '/tasks/' + task.id + '/events')
      stream.addEventListener('task', (event: MessageEvent<string>) => {
        const next = JSON.parse(event.data) as Task
        setTasks(all => all.map(item => item.id === next.id && item.updated <= next.updated ? next : item))
        if (!active(next)) stream.close()
      })
      streams.current.set(task.id, stream)
    }
  }, [tasks])

  const processUpload = useEffectEvent((item: UploadItem) => {
    const controller = new AbortController()
    const update = (changes: Partial<Pick<UploadItem,'status'|'loaded'|'error'>>) => setUploads(all => all.map(x => x.id === item.id ? {...x, ...changes} : x))
    controls.current.set(item.id, controller)
    update({ status: 'running', error: undefined })
    const request = item.file ? uploadFile(item.file,item.folder,controller.signal,loaded=>update({loaded}),item.parents) :
      ensureUploadFolder(item.folder,controller.signal)
    void request.then(() => {
      update({status: 'done', loaded: item.file?.size ?? 0})
      changed()
      if (item.file) notice('toast.uploaded')
    }).catch((error: unknown) => {
      update(controller.signal.aborted ? {status:'cancelled'} : {status:'failed', error:errorCode(error)})
    }).finally(() => { controls.current.delete(item.id) })
  })

  useEffect(() => {
    const next = uploads.find(item => item.status === 'queued')
    if (!controls.current.size && next) processUpload(next)
  }, [uploads])

  useEffect(() => {
    const current = controls.current
    const scans = dropScans.current
    const observing = streams.current
    return () => {
      for (const controller of current.values()) controller.abort()
      for (const controller of scans) controller.abort()
      for (const stream of observing.values()) stream.close()
      observing.clear()
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(undefined), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  function addFiles(files: File[], folder: string) {
    enqueue(files.slice(0,100).map(file=>pickedFile(file,folder)))
  }

  function enqueue(sources:UploadSource[]) {
    if (!sources.length) return
    const items = sources.map(source=>({...source,id:++seq.current,status:'queued' as const,loaded:0}))
    setUploads(all=>[...all.filter(item=>item.status==='failed'||item.status==='cancelled').slice(-100),
      ...all.filter(item=>item.status==='queued'||item.status==='running'),...items])
  }

  function addDropped(data:DataTransfer,folder:string) {
    const control = new AbortController()
    dropScans.current.add(control)
    void readDroppedFiles(data,folder,control.signal).then(({sources,skipped,limited})=>{
      if (control.signal.aborted) return
      enqueue(sources)
      notice(limited ? 'upload.dropLimit' : skipped ? 'upload.dropSkipped' : sources.length ? 'toast.queued' : 'upload.dropEmpty')
    }).catch(()=>{if (!control.signal.aborted) notice('upload.dropSkipped')})
      .finally(()=>{dropScans.current.delete(control)})
  }

  function cancelUpload(id: number) {
    const controller = controls.current.get(id)
    if (controller) controller.abort()
    else setUploads(all => all.map(x => x.id === id ? {...x, status:'cancelled'} : x))
  }

  function retryUpload(id: number) {
    setUploads(all => all.map(x => x.id === id ? {...x, status: 'queued', loaded: 0, error: undefined} : x))
  }

  return <WorkspaceContext.Provider value={{ caps, capError, tasks, deviceTasks, deviceJobs, strategy, setStrategy, taskError, uploads, revision, addFiles, addDropped, cancelUpload, retryUpload, refreshTasks, notice, changed }}>
    {children}
    {toast && <div className="toast" role="status">{t(toast.key)}</div>}
  </WorkspaceContext.Provider>
}
