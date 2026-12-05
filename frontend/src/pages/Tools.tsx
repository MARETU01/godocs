import { ArrowRight, CircleAlert, FilePlus2, GripVertical, Wrench } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert, FileIcon, Loading, useOperationLabel } from '../components/common'
import { useWorkspace } from '../contexts/workspace'
import { documents, errorCode, http } from '../services/api'
import type { Document, PDFWordMode, Task, TaskRequest } from '../services/api'
import { browserTarget, defaultProvider } from '../features/processing/providers'
import { browserLanguages, MAX_FILES } from '../features/processing/limits'

type Mode = 'convert' | 'pdf' | 'ocr'
const pdfTools = new Set(['pdf-merge','pdf-split','pdf-compress','pdf-extract','pdf-delete','pdf-rotate','pdf-reorder','pdf-watermark','pdf-page-numbers','pdf-encrypt','pdf-decrypt','pdf-metadata','pdf-set-metadata','pdf-png','pdf-jpg','images-pdf','pdf-txt','pdf-md','pdf-docx','pdf-ocr'])
const ocrTools = new Set(['image-txt','image-docx','pdf-ocr'])

export default function Tools({mode}: {mode: Mode}) {
  const {t} = useTranslation()
  const label = useOperationLabel()
  const {caps,capError,revision,addFiles,refreshTasks,notice,deviceJobs,strategy} = useWorkspace()
  const [params,setParams] = useSearchParams()
  const navigate = useNavigate()
  const [catalog,setCatalog] = useState<Document[]>([])
  const [selection,setSelection] = useState<string[]>(() => params.get('document') ? [params.get('document')!] : [])
  const [form,setForm] = useState<Omit<TaskRequest,'operation'|'documents'>>({})
  const [error,setError] = useState<string>()
  const [catalogError,setCatalogError] = useState<string>()
  const [pending,setPending] = useState(false)
  const [search,setSearch] = useState('')
  const [picked,setPicked] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const operations=caps?.operations.filter(item=>mode==='pdf'?pdfTools.has(item.id):mode==='ocr'?ocrTools.has(item.id):item.batch || item.id==='images-pdf') ?? []
  const selected=operations.find(item=>item.id===params.get('op')) ?? operations.find(item=>defaultProvider(item,strategy)?.available)
  const current=selected?.id
  const provider=selected?.providers.find(item=>item.id===picked) ?? (selected && defaultProvider(selected,strategy))
  const local=Boolean(provider && browserTarget(provider.executionTarget))
  const formats=provider?.inputs ?? selected?.inputs ?? []
  const languages=local ? browserLanguages : caps?.ocrLanguages ?? []
  const loaded = useMemo(() => new Map(catalog.map(doc => [doc.id, doc])),[catalog])
  const requested = params.get('document')
  useEffect(()=>{
    if (requested) setSelection([requested])
  },[requested])

  useEffect(() => {
    const control = new AbortController()
    const requested = params.get('document')
    void Promise.all([
      documents({q:search.trim(),recursive:true,limit:100},control.signal),
      requested ? http.get<Document>('/documents/' + requested,{signal:control.signal}).then(({data})=>data).catch(()=>undefined) : Promise.resolve(undefined),
    ]).then(([list,doc]) => {
      const rows = list.items.filter(file => file.format)
      if (doc?.format && !rows.some(item=>item.id===doc.id)) rows.unshift(doc)
      setCatalog(previous => [...rows, ...previous.filter(item => selection.includes(item.id) && !rows.some(row=>row.id===item.id))])
      setCatalogError(undefined)
    }).catch((cause:unknown) => {if (!control.signal.aborted)setCatalogError(errorCode(cause))})
    return () => control.abort()
  },[params,revision,search])

  const eligible=catalog.filter(doc=>doc.format && formats.includes(doc.format))
  const ordered=selection.filter(id=>eligible.some(doc=>doc.id===id))
  const canPrepareTasks = Boolean(ordered.length && provider?.available && local)
  useEffect(()=>{
    if (canPrepareTasks) void import('./Tasks').catch(()=>undefined)
  },[canPrepareTasks])
  const allowsMany=Boolean(selected?.batch || selected?.multiple)
  const parameters=provider?.parameters ?? selected?.parameters ?? []
  const wordMode = form.pdfWordMode ?? 'layout'

  function choose(operation: string) {
    setError(undefined)
    setForm({})
    setPicked(undefined)
    const next=new URLSearchParams(params)
    next.set('op',operation)
    setParams(next,{replace:true})
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!selected || !provider?.available || !ordered.length) return
    setPending(true)
    setError(undefined)
    try {
      const options = Object.fromEntries(Object.entries(form).filter(([key])=>key==='filename' || parameters.includes(key)))
      const body: TaskRequest={...options,operation:selected.id,providerId:provider.id,documents:allowsMany ? ordered : ordered.slice(0,1)}
      if(parameters.includes('language') && !body.language)body.language=languages[0]
      if(parameters.includes('rotation') && !body.rotation)body.rotation=90
      if (local) {
        const inputs = body.documents.map(id => {
          const doc = loaded.get(id)!
          return {document:id,version:doc.version.id,format:doc.format!,name:doc.name,size:doc.version.size,sha256:doc.version.sha256}
        })
        const id = deviceJobs.add({request:body,inputs,output:selected.output})
        void navigate('/tasks?highlight='+id)
        return
      }
      const route=mode==='convert'?'/conversions':mode==='pdf'?'/pdf':'/ocr'
      const {data}=await http.post<Task>(route,body)
      refreshTasks()
      notice('toast.task')
      void navigate('/tasks?highlight='+data.id)
    } catch(cause){setError(local && cause instanceof Error ? cause.message : errorCode(cause))} finally{setPending(false)}
  }

  function shift(id: string,direction: number) {
    setSelection(all=>{
      const next=[...all]
      const a=next.indexOf(id),b=a+direction
      if(a>=0&&b>=0&&b<next.length){
        const other=next[b]
        if (other) { next[a]=other;next[b]=id }
      }
      return next
    })
  }

  if (!caps) return capError ? <Alert code={capError} /> : <Loading />
  return <>
    <header className="page-heading"><div><h1>{t('nav.'+mode)}</h1><p className="muted">{t('tools.'+mode+'Description')}</p></div></header>
    <div className="tools-layout">
      <aside className="panel tool-menu" aria-label={t('home.tools')}>
        {operations.map(item=><button key={item.id} className={'plain tool-option'+(item.id===current?' selected':'')} aria-pressed={item.id===current} onClick={()=>choose(item.id)}>
          <span className="mini-icon"><FileIcon format={item.inputs[0]} size={16} /></span><span>{label(item)}</span>{!defaultProvider(item,strategy)?.available && <span className="engine-dot" title={t('tools.engineRequired')} aria-label={t('tools.engineRequired')} />}
        </button>)}
      </aside>
      {selected && <section className="panel tool-form" onDragOver={event=>event.preventDefault()} onDrop={event=>{
        if (!event.dataTransfer.types.includes('Files') ||
          Array.from(event.dataTransfer.items).some(item=>item.webkitGetAsEntry?.()?.isDirectory)) return
        event.preventDefault()
        event.stopPropagation()
        if (!provider?.available) return
        const files=Array.from(event.dataTransfer.files).filter(file=>formats.includes(file.name.split('.').at(-1)?.toLowerCase() ?? ''))
        if (files.length) {addFiles(files,'');notice('toast.queued')}
        else setError('format')
      }}>
        <div className="section-heading"><div><h2>{label(selected)}</h2><p className="muted">{formats.map(ext=>ext.toUpperCase()).join(', ')} → {selected.output.toUpperCase()}</p></div><span className="status">{provider?.engine}</span></div>
        {selected.providers.length>1 && <label className="field-stack">{t('engine.choose')}
          <select value={provider?.id} onChange={event=>{setPicked(event.target.value);setForm({});setError(undefined)}}>
            {selected.providers.map(item=><option key={item.id} value={item.id}>{item.engine} · {t('engine.'+item.executionTarget)}{!item.available && ' · '+t('engine.'+item.unavailableReason)}</option>)}
          </select>
        </label>}
        {(provider?.limitation ?? selected.limitation) && <p className="notice"><CircleAlert size={16} />{t('limit.'+
          (parameters.includes('pdfWordMode') && wordMode!=='layout' ? 'pdfWordMode.'+wordMode : provider?.limitation ?? selected.limitation))}</p>}
        {local && <p className="muted">{t('engine.deviceNotice')}</p>}
        {!provider?.available ? <div className="empty"><span className="tool-icon neutral"><Wrench size={21} /></span><div><strong>{t('engine.'+(provider?.unavailableReason ?? 'engineRequired'))}</strong><Link className="text-link" to="/settings">{t('nav.settings')} <ArrowRight size={14} /></Link></div></div> :
          <form className="field-stack" onSubmit={submit}>
            <div className="section-heading form-heading"><h3>{t('tools.files')}</h3><button type="button" onClick={()=>input.current?.click()}><FilePlus2 size={16} />{t('upload.title')}</button></div>
            <input type="file" hidden ref={input} multiple={allowsMany} accept={formats.map(v=>'.'+v).join(',')} aria-label={t('upload.title')} onChange={event=>{addFiles(Array.from(event.target.files??[]),'');event.target.value='';notice('toast.queued')}} />
            <Alert code={catalogError} />
            <input aria-label={t('documents.search')} placeholder={t('documents.search')} value={search} onChange={event=>setSearch(event.target.value)} />
            {eligible.length ? <div className="document-picker">
              {eligible.filter(doc=>!search || doc.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(doc=><label key={doc.id} className="check-label">
                <input name="document" type={allowsMany?'checkbox':'radio'} checked={ordered.includes(doc.id)} onChange={event=>setSelection(items=>allowsMany?event.target.checked?[...items,doc.id]:items.filter(id=>id!==doc.id):[doc.id])} /><FileIcon format={doc.format} size={16} />{doc.name}
              </label>)}
            </div> : <p className="muted">{t('tools.noFiles')}</p>}
            {selected.multiple && ordered.length>1 && <ol className="order-list">
              {ordered.map((id,i)=><li key={id}><GripVertical size={15}/><span>{loaded.get(id)?.name}</span><button type="button" disabled={i===0} onClick={()=>shift(id,-1)} aria-label={t('tools.moveUp')}>↑</button><button type="button" disabled={i===ordered.length-1} onClick={()=>shift(id,1)} aria-label={t('tools.moveDown')}>↓</button></li>)}
            </ol>}
            <div className="field-grid">
              {parameters.includes('pages') && <label>{t('tools.pages')}<input required={['pdf-extract','pdf-delete','pdf-reorder'].includes(selected.id)} placeholder={parameters.includes('dpi')?'1-3':'1,3-5'} value={form.pages??''} onChange={event=>setForm({...form,pages:event.target.value})}/></label>}
              {parameters.includes('dpi') && <label>{t('tools.dpi')}<input type="number" min={72} max={250} placeholder="144" value={form.dpi??''} onChange={event=>setForm({...form,dpi:Number(event.target.value)||undefined})}/></label>}
              {parameters.includes('rotation') && <label>{t('tools.rotation')}<select value={form.rotation??90} onChange={event=>setForm({...form,rotation:Number(event.target.value)})}>{[90,180,270].map(n=><option key={n} value={n}>{n}°</option>)}</select></label>}
              {parameters.includes('pdfWordMode') && <label>{t('tools.pdfWordMode')}<select value={wordMode} onChange={event=>setForm({...form,pdfWordMode:event.target.value as PDFWordMode})}>
                {(['layout','image','text'] as const).map(mode=><option key={mode} value={mode}>{t('pdfWordMode.'+mode)}</option>)}
              </select></label>}
              {parameters.includes('language') && !(parameters.includes('pdfWordMode') && wordMode==='image') && <label>{t('tools.language')}<select value={form.language??languages[0]} onChange={event=>setForm({...form,language:event.target.value})}>{languages.map(lang=><option key={lang} value={lang}>{t('ocrLanguage.'+lang,{defaultValue:lang})}</option>)}</select></label>}
              {parameters.includes('text') && <label>{t(selected.id==='pdf-set-metadata'?'tools.metadataTitle':'tools.watermark')}<input required maxLength={160} value={form.text??''} onChange={event=>setForm({...form,text:event.target.value})}/></label>}
              {parameters.includes('password') && <label>{t('password')}<input required type="password" maxLength={127} autoComplete="off" value={form.password??''} onChange={event=>setForm({...form,password:event.target.value})}/></label>}
              <label>{t('tools.filename')}<input maxLength={160} value={form.filename??''} onChange={event=>setForm({...form,filename:event.target.value})}/></label>
            </div>
            <Alert code={error} />
            {local && ordered.length>MAX_FILES && <Alert code="limit" />}
            <button className="primary run-tool" disabled={pending || ordered.length<(selected.id==='pdf-merge'?2:1) || local && ordered.length>MAX_FILES}>{t('tools.run')}<ArrowRight size={17}/></button>
          </form>}
      </section>}
    </div>
  </>
}
