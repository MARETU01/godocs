import { HardDrive, Languages, Moon, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Theme } from '../App'
import { Alert, Loading } from '../components/common'
import { useWorkspace } from '../contexts/workspace'
import { bytes } from '../services/api'
import type { Provider } from '../services/api'
import { strategies } from '../features/processing/providers'
import type { Strategy } from '../features/processing/providers'

export default function Settings({theme,setTheme}: {theme:Theme;setTheme:(value:Theme)=>void}) {
  const {t,i18n}=useTranslation()
  const {caps,capError,strategy,setStrategy}=useWorkspace()
  const engines = new Map<string,{provider:Provider; formats:Set<string>; limitations:Set<string>}>()
  for (const op of caps?.operations ?? []) {
    for (const provider of op.providers) {
      const item = engines.get(provider.id) ?? {provider,formats:new Set<string>(),limitations:new Set<string>()}
      if (provider.available) item.provider = provider
      for (const format of provider.inputs ?? op.inputs) item.formats.add(format.toUpperCase()+' → '+op.output.toUpperCase())
      const limit = provider.limitation ?? op.limitation
      if (limit) item.limitations.add(limit)
      engines.set(provider.id,item)
    }
  }
  if (caps?.editorProvider) engines.set(caps.editorProvider.id, {
    provider:caps.editorProvider, formats:new Set(caps.editorProvider.inputs?.map(format=>format.toUpperCase())),limitations:new Set(),
  })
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
        {caps?.runtime && <>
          <p>{t('settings.runtime',{...caps.runtime})}</p>
          <p>{t(caps.runtime.authentication ? 'settings.authOn' : 'settings.authOff')}</p>
          <p className="muted">{t('settings.restart')}</p>
        </>}
      </section>
      <section className="panel settings-panel engines">
        <h2>{t('settings.engines')}</h2>
        <p className="muted">{t('settings.engineDescription')}</p>
        <label>{t('engine.strategy')}<select value={strategy} onChange={event=>setStrategy(event.target.value as Strategy)}>
          {strategies.map(value=><option key={value} value={value}>{t('engine.strategy.'+value)}</option>)}
        </select></label>
        <Alert code={capError}/>
        {!caps&&!capError&&<Loading/>}
        {caps&&<div className="engine-list">
          {[...engines.values()].map(({provider,formats,limitations})=><div className="engine-detail" key={provider.id}>
            <div><strong>{provider.engine}{provider.version && ' · '+provider.version}</strong><span className={'status'+(provider.available?' status-success':'')}>{t('engine.'+(provider.available ? provider.executionTarget : provider.unavailableReason ?? 'engineRequired'))}</span></div>
            <p className="muted">{[...formats].join(' · ')}</p>
            {provider.experimental && <p className="muted">{t('engine.experimental')}</p>}
            {[...limitations].map(limit=><p className="muted" key={limit}>{t('limit.'+limit)}</p>)}
          </div>)}
        </div>}
      </section>
    </div>
  </>
}
