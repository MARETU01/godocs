import { HardDrive, Languages, Moon, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Theme } from '../App'
import { Alert, Loading } from '../components/common'
import { useWorkspace } from '../contexts/workspace'
import { bytes } from '../services/api'

export default function Settings({theme,setTheme}: {theme:Theme;setTheme:(value:Theme)=>void}) {
  const {t,i18n}=useTranslation()
  const {caps,capError}=useWorkspace()
  const engines = caps ? Array.from(new Map(caps.operations.map(op=>[op.engine, caps.operations.some(x=>x.engine===op.engine&&x.available)]))) : []
  return <>
    <div className="page-heading"><div><h1>{t('nav.settings')}</h1><p className="muted">{t('settings.description')}</p></div></div>
    <div className="settings-grid">
      <section className="panel settings-panel">
        <h2>{t('settings.appearance')}</h2>
        <label><Moon size={17}/>{t('settings.theme')}<select aria-label={t('settings.theme')} value={theme} onChange={event=>setTheme(event.target.value as Theme)}>
          {(['system','light','dark'] as const).map(value=><option value={value} key={value}>{t('settings.'+value)}</option>)}
        </select></label>
        <label><Languages size={17}/>{t('settings.language')}<select aria-label={t('settings.language')} value={i18n.language} onChange={event=>{void i18n.changeLanguage(event.target.value)}}>
          <option value="en">{t('settings.english')}</option><option value="zh-CN">{t('settings.chinese')}</option>
        </select></label>
      </section>
      <section className="panel settings-panel">
        <h2>{t('settings.workspace')}</h2>
        <p><ShieldCheck size={17} /> {t('shell.local')}</p>
        {caps&&<p><HardDrive size={17}/> {t('upload.limit',{size:bytes(caps.uploadBytes)})}</p>}
      </section>
      <section className="panel settings-panel engines">
        <h2>{t('settings.engines')}</h2>
        <p className="muted">{t('settings.engineDescription')}</p>
        <Alert code={capError}/>
        {!caps&&!capError&&<Loading/>}
        {caps&&<div className="engine-list">
          {[...engines,['ONLYOFFICE Docs',caps.office] as const].map(([name,ready])=><div key={name}><strong>{name}</strong><span className={'status'+(ready?' status-success':'')}>{t(ready?'settings.ready':'tools.engineRequired')}</span></div>)}
        </div>}
      </section>
    </div>
  </>
}
