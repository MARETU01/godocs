import {FilePlus2, FolderTree, Upload} from 'lucide-react'
import {useEffect, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {FileIcon,useOperationLabel} from '../../components/common'
import {CompetitionAttribution} from '../../components/CompetitionAttribution'
import {quickTools} from '../../config/features'
import {useWorkspace} from '../../contexts/workspace'
import {documents,type Document} from '../../services/api'

export function Launcher({create,upload,open,showFiles,tool,visible}: {
  create:(format?:string)=>void; upload:()=>void; open:(doc:Document)=>void; showFiles:()=>void; tool:(href:string)=>void; visible:boolean;
}) {
  const {t} = useTranslation()
  const label = useOperationLabel()
  const {caps,revision} = useWorkspace()
  const [recent,setRecent] = useState<Document[]>([])
  useEffect(()=>{
    if (!visible) return
    const controller = new AbortController()
    void documents({recent:true,limit:6},controller.signal).then(result=>{
      if (!controller.signal.aborted) setRecent(result.items.filter(doc=>doc.format))
    }).catch(()=>undefined)
    return ()=>controller.abort()
  },[revision,visible])
  return <div className="workspace-launcher">
    <div className="launcher-title"><div className="launcher-mark"><FolderTree size={24}/></div><h1>{t('home.title')}</h1></div>
    <div className="button-row launcher-actions">
      <button className="primary" disabled={!caps} onClick={()=>create()}><FilePlus2 size={16}/>{t('documents.create')}</button>
      <button onClick={upload}><Upload size={16}/>{t('upload.title')}</button>
      <button onClick={showFiles}><FolderTree size={16}/>{t('nav.documents')}</button>
    </div>
    <section className="launcher-section"><h2>{t('workbench.newFromFormat')}</h2>
      <div className="launcher-grid">{caps?.formats.filter(format=>format.create).map(item=><button
        key={item.extension} onClick={()=>create(item.extension)}><FileIcon format={item.extension} size={20}/><span>{item.extension.toUpperCase()}</span></button>)}</div>
    </section>
    <section className="launcher-section"><h2>{t('home.tools')}</h2>
      <div className="launcher-grid">{quickTools.filter(item=>caps?.operations.some(op=>op.id===item.id)).map(item=><button
        key={item.id} onClick={()=>tool(item.route+'?op='+item.id)}><FileIcon format={item.from} size={17}/><span>{label(item.id)}</span></button>)}</div>
    </section>
    {recent.length>0 && <section className="launcher-section"><h2>{t('home.recent')}</h2>
      <div className="launcher-recent">{recent.map(doc=><button key={doc.id} className="plain" title={doc.name} onClick={()=>open(doc)}><FileIcon size={16} format={doc.format}/>{doc.name}</button>)}</div>
    </section>}
    <section className="launcher-section launcher-competition" aria-label={t('home.competition')}>
      <h2>{t('home.competition')}</h2>
      <CompetitionAttribution/>
    </section>
  </div>
}
