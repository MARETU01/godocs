import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Loading } from '../../components/common'
import { useWorkspace } from '../../contexts/workspace'
import { active, errorCode, http, resultURL, type Document, type Task } from '../../services/api'

const loadViewer = () => import('../pdf/PDFViewer')
const PDFViewer = lazy(loadViewer)

export default function OfficePreview({source}: {source:Document}) {
  const {t} = useTranslation()
  const {caps, deviceJobs, deviceTasks, tasks, refreshTasks} = useWorkspace()
  const [job,setJob] = useState<{id:string; local:boolean}>()
  const [error,setError] = useState<string>()
  const [starting,setStarting] = useState(false)
  const attempted = useRef(false)
  const operation = caps?.operations.find(item=>item.id === source.format+'-pdf')
  const provider = operation?.providers.find(item=>item.available && item.executionTarget === 'external-cli') ??
    operation?.providers.find(item=>item.available && item.id === 'libreoffice-wasm')
  const serverTask = !job?.local ? tasks.find(item=>item.id === job?.id) : undefined
  const deviceTask = job?.local ? deviceTasks.find(item=>item.id === job.id) : undefined
  const task = serverTask ?? deviceTask
  const preview = task?.status === 'succeeded' ? (deviceTask ? deviceJobs.resultBlob(task.id) : resultURL(task.id)) : undefined

  useEffect(()=>{
    if (job?.local || !job || task) return
    const timer = window.setTimeout(refreshTasks,1000)
    return () => window.clearTimeout(timer)
  },[job,task,refreshTasks])

  async function start() {
    if (!operation || !provider || !source.format) return
    setError(undefined)
    setStarting(true)
    try {
      const request = {operation:operation.id, documents:[source.id], providerId:provider.id}
      if (provider.id === 'libreoffice-wasm') {
        const id = deviceJobs.add({request,output:'pdf',inputs:[{
          document:source.id,version:source.version.id,format:source.format,name:source.name,size:source.version.size,sha256:source.version.sha256,
        }]},true)
        setJob({id,local:true})
      } else {
        const {data} = await http.post<Task>('/conversions',request)
        if (data.inputs[0]?.version !== source.version.id) {
          void http.post('/tasks/'+data.id+'/cancel').catch(()=>undefined)
          setError('conflict')
          return
        }
        setJob({id:data.id,local:false})
        refreshTasks()
      }
    } catch (cause) {setError(errorCode(cause))}
    finally {setStarting(false)}
  }

  const startPreview = useEffectEvent(()=>{void start()})
  const providerID = provider?.id
  useEffect(()=>{
    if (!providerID || attempted.current) return
    attempted.current = true
    void loadViewer().catch(()=>undefined)
    startPreview()
  },[providerID])

  if (!provider && !job) return null
  return <section aria-label={t('editor.officePDF')}>
    <Alert code={error ?? task?.error} />
    {preview ? <Suspense fallback={<Loading />}><PDFViewer source={preview}/></Suspense> :
      starting || job && (!task || active(task)) ? <Loading /> :
        <button disabled={!provider} onClick={()=>{void start()}}>{t('editor.officePDF')}</button>}
  </section>
}
