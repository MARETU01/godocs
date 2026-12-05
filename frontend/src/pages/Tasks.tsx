import { ArrowDownToLine, ClipboardList, LoaderCircle, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Alert, CloseableDialog, FileIcon, useOperationLabel } from '../components/common'
import { useWorkspace } from '../contexts/workspace'
import { active, bytes, errorCode, http, resultURL } from '../services/api'
import type { Task } from '../services/api'

export default function Tasks() {
  const {t,i18n} = useTranslation()
  const operationLabel = useOperationLabel()
  const {tasks,taskError,uploads,cancelUpload,retryUpload,refreshTasks,notice,deviceTasks,deviceJobs} = useWorkspace()
  const [params]=useSearchParams()
  const [filter,setFilter]=useState('all')
  const [error,setError]=useState<string>()
  const [retryTask,setRetryTask]=useState<Task>()
  const [password,setPassword]=useState('')
  const [pending,setPending]=useState(false)
  const shown=tasks.filter(task=>filter==='all' || filter==='active'&&active(task) || filter==='finished'&&!active(task))
  const shownDevice=deviceTasks.filter(task=>filter==='all' || filter==='active'&&active(task) || filter==='finished'&&!active(task))

  async function action(task:Task, kind:'cancel'|'retry', secret='') {
    setPending(true)
    setError(undefined)
    try{
      await http.post('/tasks/'+task.id+'/'+kind,kind==='retry'?{password:secret}:undefined)
      refreshTasks()
      setRetryTask(undefined)
      setPassword('')
      notice('toast.taskUpdated')
    }catch(cause){setError(errorCode(cause))}finally{setPending(false)}
  }

  function retry(event:FormEvent){
    event.preventDefault()
    if(retryTask) void action(retryTask,'retry',password)
  }

  return <>
    <div className="page-heading"><div><h1>{t('nav.tasks')}</h1><p className="muted">{t('tasks.description')}</p></div></div>
    {uploads.length>0 && <section className="section panel task-panel">
      <div className="section-heading"><h2>{t('tasks.uploads')}</h2></div>
      {uploads.map(item=><div className="task-row" key={item.id}>
        <span className="file-icon"><FileIcon size={19} format={item.file?.name.split('.').pop()} /></span>
        <div className="task-text"><strong>{[item.folder,item.file?.name].filter(Boolean).join('/')}</strong><p className="muted">{t('upload.state.'+item.status)}{item.error&&' · '+t('error.'+item.error)}</p>
          {item.status==='running' && item.file && <progress aria-label={t('upload.state.running')} max={Math.max(1,item.file.size)} value={item.loaded} />}
        </div>
        <div className="button-row">
          {['queued','running'].includes(item.status) && <button aria-label={t('cancel')} className="icon-button" onClick={()=>cancelUpload(item.id)}><X size={17}/></button>}
          {['failed','cancelled'].includes(item.status) && <button aria-label={t('retry')} className="icon-button" onClick={()=>retryUpload(item.id)}><RotateCcw size={17}/></button>}
        </div>
      </div>)}
    </section>}
    <section className="panel task-panel">
      <div className="section-heading"><h2>{t('tasks.conversions')}</h2><select aria-label={t('tasks.filter')} value={filter} onChange={event=>setFilter(event.target.value)}>
        <option value="all">{t('tasks.all')}</option><option value="active">{t('tasks.active')}</option><option value="finished">{t('tasks.finished')}</option>
      </select></div>
      <Alert code={taskError} />
      {!retryTask && <Alert code={error} />}
      {shownDevice.map(task=><div className={'task-row'+(params.get('highlight')===task.id?' highlighted':'')} key={task.id}>
        <span className="file-icon">{active(task)?<LoaderCircle className="spin" size={18}/>:<ClipboardList size={18}/>}</span>
        <div className="task-text">
          <strong>{operationLabel(task.operation)} · {t('engine.thisDevice')}</strong>
          <p className="muted">{task.inputs.map(input=>input.name).join(', ')}</p>
          {task.error && <p className="muted">{t('error.'+task.error)}</p>}
          {active(task) && <p className="muted">{t('engine.deviceNotice')}</p>}
          {task.confidence !== undefined && <p className="muted">{t('engine.confidence',{value:Math.round(task.confidence)})}</p>}
          {task.operation === 'pdf-docx' && task.status === 'succeeded' && task.confidence !== undefined && task.confidence < 70 &&
            <p className="muted">{t('engine.lowPDFWordConfidence')}</p>}
        </div>
        <div className="task-state">
          <span className={'status '+(task.status==='succeeded'?'status-success':'')}>{t('taskState.'+task.status)}</span>
          {active(task) && <span className="muted">{t('stage.'+task.stage)}</span>}
          {active(task) && task.progress !== undefined && <progress aria-label={t('stage.'+task.stage)} max={1} value={task.progress} />}
          {task.status==='succeeded' && !task.download && <span className="muted">{t('engine.resultExpired')}</span>}
        </div>
        <div className="button-row">
          {task.download && <a className="button" href={task.download} download={task.name}><ArrowDownToLine size={16}/>{t('download')}{task.size!==undefined&&' · '+bytes(task.size)}</a>}
          {active(task) && <button onClick={()=>deviceJobs.cancel(task.id)}>{t('cancel')}</button>}
          {!active(task) && !task.download && task.replay && <button onClick={()=>deviceJobs.retry(task.id)}><RotateCcw size={15}/>{t('retry')}</button>}
        </div>
      </div>)}
      {shown.length ? shown.map(task=><div className={'task-row'+(params.get('highlight')===task.id?' highlighted':'')} key={task.id}>
        <span className="file-icon">{active(task)?<LoaderCircle className="spin" size={18}/>:<ClipboardList size={18}/>}</span>
        <div className="task-text"><strong>{operationLabel(task.operation)}</strong><p className="muted">{task.inputs.map(input=>input.name).join(', ')} · {new Date(task.created).toLocaleString(i18n.language)}</p>{task.error&&<p className="muted">{t('error.'+task.error)}</p>}</div>
        <div className="task-state"><span className={'status '+(task.status==='succeeded'?'status-success':'')}>{t('taskState.'+task.status)}</span>{active(task)&&<span className="muted">{t('stage.'+task.stage)}</span>}</div>
        <div className="button-row">
          {task.status==='succeeded' && <a href={resultURL(task.id)} className="button"><ArrowDownToLine size={16}/>{t('download')}{typeof task.size==='number'&&' · '+bytes(task.size)}</a>}
          {active(task)&&<button disabled={pending} onClick={()=>{void action(task,'cancel')}}>{t('cancel')}</button>}
          {['failed','cancelled','interrupted'].includes(task.status)&&<button disabled={pending} onClick={()=>{if(task.needsPassword){setError(undefined);setRetryTask(task)}else void action(task,'retry')}}><RotateCcw size={15}/>{t('retry')}</button>}
        </div>
      </div>):!shownDevice.length && <div className="empty"><span className="tool-icon neutral"><ClipboardList size={20}/></span><div><strong>{t('tasks.empty')}</strong><p>{t('tasks.emptyDescription')}</p></div></div>}
    </section>
    {retryTask&&<CloseableDialog title={t('retry')} close={()=>{if(!pending){setRetryTask(undefined);setPassword('');setError(undefined)}}}>
      <form onSubmit={retry} className="field-stack"><label>{t('password')}<input type="password" required maxLength={127} value={password} onChange={event=>setPassword(event.target.value)}/></label><Alert code={error}/><button className="primary" disabled={pending}>{t('retry')}</button></form>
    </CloseableDialog>}
  </>
}
