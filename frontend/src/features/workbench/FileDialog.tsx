import {useState, type FormEvent} from 'react'
import {useTranslation} from 'react-i18next'
import {Alert, CloseableDialog} from '../../components/common'
import {useWorkspace} from '../../contexts/workspace'
import {copyDocument, createDocument, deleteDocument, errorCode, updateDocumentLocation, type Document} from '../../services/api'
import type {FileAction} from './Explorer'

export function FileDialog({action,close,save,remove,canDelete}: {
  action:FileAction; close:()=>void; save:(doc:Document,open:boolean,pane?:string)=>void;
  remove:(doc:Document)=>void; canDelete:(doc:Document)=>boolean;
}) {
  const {t} = useTranslation()
  const {caps,changed,notice} = useWorkspace()
  const doc = 'doc' in action ? action.doc : undefined
  const [name,setName] = useState(()=>{
    if (action.kind !== 'copy') return doc?.name ?? ''
    return doc?.format ? doc.name.replace(/(\.[^.]+)$/,' (2)$1') : doc?.name+' (2)'
  })
  const [folder,setFolder] = useState(doc?.folder ?? '')
  const [format,setFormat] = useState('format' in action && action.format || 'md')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState<string>()
  const blocked = action.kind === 'delete' && doc && !canDelete(doc)

  async function submit(event:FormEvent) {
    event.preventDefault()
    if (busy || blocked) return
    setError(undefined)
    setBusy(true)
    const trimmed = name.trim()
    try {
      switch (action.kind) {
        case 'create': {
          const filename = trimmed.toLowerCase().endsWith('.'+format) ? trimmed : trimmed+'.'+format
          save(await createDocument(filename,action.folder,'file'),true,action.pane)
          break
        }
        case 'folder':
          save(await createDocument(trimmed,action.folder,'folder'),false)
          break
        case 'rename':
          save(await updateDocumentLocation(action.doc.id,trimmed,action.doc.folder ?? ''),false)
          break
        case 'move':
          save(await updateDocumentLocation(action.doc.id,action.doc.name,folder.trim()),false)
          break
        case 'copy':
          save(await copyDocument(action.doc.id,trimmed,folder.trim()),false)
          break
        case 'delete':
          await deleteDocument(action.doc.id,!action.doc.format)
          remove(action.doc)
          break
      }
      changed()
      notice('toast.saved')
      close()
    } catch (cause) {setError(errorCode(cause))} finally {setBusy(false)}
  }

  return <CloseableDialog title={t(action.kind === 'rename' || action.kind==='move' ? 'workbench.'+action.kind : 'documents.dialog.'+action.kind)}
    close={()=>{if (!busy) close()}}>
    <form className="field-stack" onSubmit={event=>{void submit(event)}}>
      {action.kind==='delete' ? <p>{t(doc?.format ? 'documents.confirmDelete' : 'workbench.deleteFolder',{count:1,name:doc?.name})}</p> :
        action.kind!=='move' && <label>{t('documents.name')}<input autoFocus value={name} maxLength={180} required onChange={event=>setName(event.target.value)}/></label>}
      {(action.kind==='copy' || action.kind==='move') && <label>{t('documents.target')}<input autoFocus={action.kind==='move'} value={folder} maxLength={240} placeholder={t('documents.rootFolder')} onChange={event=>setFolder(event.target.value)}/></label>}
      {action.kind==='create' && <label>{t('documents.format')}<select value={format} onChange={event=>setFormat(event.target.value)}>
        {caps?.formats.filter(item=>item.create).map(item=><option key={item.extension} value={item.extension}>{item.extension.toUpperCase()}</option>)}
      </select></label>}
      {blocked && <p role="alert" className="notice error">{t('workbench.deleteUnsaved')}</p>}
      <Alert code={error}/>
      <div className="dialog-buttons"><button type="button" onClick={close} disabled={busy}>{t('cancel')}</button>
        <button className={action.kind==='delete' ? 'danger' : 'primary'} disabled={busy || blocked || action.kind==='create' && !caps}>{t(action.kind==='delete' ? 'delete' : 'save')}</button></div>
    </form>
  </CloseableDialog>
}
