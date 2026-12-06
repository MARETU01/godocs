import { Activity, ChevronDown, Languages, Palette, SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Theme } from '../App'
import { Alert, Loading } from '../components/common'
import { CompetitionAttribution } from '../components/CompetitionAttribution'
import { useWorkspace } from '../contexts/workspace'
import { strategies } from '../features/processing/providers'
import type { Provider } from '../services/api'

const themes: Theme[] = ['system', 'light', 'dark']

export default function Settings({theme,setTheme}: {theme:Theme;setTheme:(value:Theme)=>void}) {
  const {t,i18n} = useTranslation()
  const {caps,capError,strategy,setStrategy} = useWorkspace()
  const engines = new Map<string,Provider>()
  for (const operation of caps?.operations ?? []) {
    for (const provider of operation.providers) {
      if (provider.available || !engines.has(provider.id)) engines.set(provider.id,provider)
    }
  }
  if (caps?.editorProvider) engines.set(caps.editorProvider.id,caps.editorProvider)

  return <div className="settings-page">
    <h1>{t('nav.settings')}</h1>
    <div className="settings-layout">
      <section className="panel settings-card" aria-labelledby="appearance-heading">
        <header className="settings-card-heading">
          <span className="tool-icon green"><Palette size={20} aria-hidden="true" /></span>
          <h2 id="appearance-heading">{t('settings.appearance')}</h2>
        </header>
        <fieldset className="settings-theme">
          <legend>{t('settings.theme')}</legend>
          <div className="settings-theme-options">
            {themes.map(value => <label className="settings-theme-choice" key={value}>
              <span className="settings-theme-preview" aria-hidden="true">
                {value !== 'dark' && <span className="settings-theme-sample" />}
                {value !== 'light' && <span className="settings-theme-sample sample-dark" />}
              </span>
              <span className="settings-theme-label">
                <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} />
                {t('settings.'+value)}
              </span>
            </label>)}
          </div>
        </fieldset>
        <label className="settings-language">
          <span><Languages size={18} aria-hidden="true" />{t('settings.language')}</span>
          <select value={i18n.language} onChange={event => { void i18n.changeLanguage(event.target.value) }}>
            <option value="en" lang="en">{t('settings.english')}</option>
            <option value="zh-CN" lang="zh-CN">{t('settings.chinese')}</option>
          </select>
        </label>
      </section>

      <section className="panel settings-card" aria-labelledby="processing-heading">
        <header className="settings-card-heading">
          <span className="tool-icon green"><SlidersHorizontal size={20} aria-hidden="true" /></span>
          <h2 id="processing-heading">{t('settings.processing')}</h2>
        </header>
        <fieldset className="settings-strategy">
          <legend>{t('engine.strategy')}</legend>
          <div className="settings-strategy-options">
            {strategies.map(value => <label className="settings-strategy-choice" key={value}>
              <input type="radio" name="strategy" value={value} checked={strategy === value}
                aria-labelledby={'strategy-'+value} aria-describedby={'strategy-description-'+value}
                onChange={() => setStrategy(value)} />
              <span>
                <strong id={'strategy-'+value}>{t('engine.strategy.'+value)}</strong>
                <small id={'strategy-description-'+value}>{t('settings.strategy.'+value)}</small>
              </span>
            </label>)}
          </div>
        </fieldset>
      </section>

      <details className="panel settings-diagnostics">
        <summary className="settings-card-heading">
          <span className="tool-icon neutral"><Activity size={20} aria-hidden="true" /></span>
          <span className="settings-diagnostics-title">{t('settings.engines')}</span>
          <ChevronDown size={19} className="settings-chevron" aria-hidden="true" />
        </summary>
        <div className="settings-diagnostics-body">
          <Alert code={capError} />
          {!caps && !capError && <Loading />}
          {caps && <ul className="settings-engine-list">
            {[...engines.values()].map(provider => <li key={provider.id}>
              <span className="settings-engine-name">
                <strong>{provider.engine}</strong>
                {provider.version && <small>{provider.version}</small>}
              </span>
              <span className={'status'+(provider.available ? ' status-success' : '')}>
                {t('engine.'+(provider.available ? provider.executionTarget : provider.unavailableReason ?? 'engineRequired'))}
              </span>
            </li>)}
          </ul>}
        </div>
      </details>

      <section className="panel settings-card settings-about" aria-label={t('settings.about')}>
        <h2>{t('settings.about')}</h2>
        <CompetitionAttribution/>
      </section>
    </div>
  </div>
}
