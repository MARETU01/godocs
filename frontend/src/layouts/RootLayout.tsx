import { Activity, ArrowUpRight, ChevronDown, CircleHelp, FileText, Languages, LogOut, Menu, ShieldCheck, Upload } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { navigation } from '../config/features'
import { useWorkspace } from '../contexts/workspace'
import { active } from '../services/api'

export function RootLayout({ logout }: { logout?: () => void }) {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  const { tasks, uploads, deviceTasks } = useWorkspace()
  const [expanded, setExpanded] = useState(false)
  const current = navigation.find(item => item.path === pathname)
  const working = tasks.filter(active).length + deviceTasks.filter(active).length + uploads.filter(x => x.status === 'queued' || x.status === 'running').length
  const editor = pathname.startsWith('/editor/') || pathname.startsWith('/office-editor/')
  return <div className={'app-shell' + (editor ? ' editor-shell' : '')}>
    {!editor && <aside className={'sidebar' + (expanded ? ' menu-open' : '')}>
      <Link className="brand" to="/" onClick={() => setExpanded(false)}>
        <span className="brand-mark"><FileText size={22} /></span>
        <span>{t('brand')}<small>{t('brandSub')}</small></span>
      </Link>
      <div className="side-body">
        <div className="side-label">{t('nav.workspace')}</div>
        <nav aria-label={t('nav.workspace')}>
          {navigation.slice(0, 6).map(item => <NavLink key={item.path} to={item.path} end onClick={() => setExpanded(false)}>
            <item.icon size={19} /><span>{t('nav.' + item.key)}</span>{item.key === 'tasks' && working > 0 && <span className="task-count">{working}</span>}
          </NavLink>)}
        </nav>
        <div className="side-label side-section">{t('nav.preferences')}</div>
        <nav aria-label={t('nav.preferences')}>
          <NavLink to="/settings" onClick={() => setExpanded(false)}><CircleHelp size={19} /><span>{t('nav.settings')}</span></NavLink>
          {logout && <button className="nav-button" onClick={logout}><LogOut size={19} />{t('auth.logout')}</button>}
        </nav>
      </div>
      <div className="side-footer"><ShieldCheck size={17} /><span>{t('shell.local')}</span></div>
    </aside>}
    <div className="work-area">
      <header className="topbar">
        <div className="crumb">
          {editor ? <Link to="/documents" className="back-link">{t('nav.documents')}</Link> : <button className="icon-button mobile-menu" aria-label={t('nav.menu')} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><Menu size={21} /></button>}
          {!editor && <span className="crumb-root">{t('brand')}</span>}<ChevronDown className="crumb-separator" size={14} /> <strong>{t(editor ? 'editor.title' : 'nav.' + (current?.key ?? 'home'))}</strong>
        </div>
        <div className="top-actions">
          <Link className="top-status" to="/tasks"><Activity size={16} /><span>{working ? t('shell.active', { count: working }) : t('shell.idle')}</span></Link>
          <button className="icon-button language" aria-label={t('settings.switchLanguage')} onClick={() => { void i18n.changeLanguage(i18n.language === 'en' ? 'zh-CN' : 'en') }}><Languages size={19} /></button>
          {!editor && <Link className="button primary top-upload" to="/documents?upload=1"><Upload size={16} /><span>{t('upload.title')}</span><ArrowUpRight size={14} className="upload-arrow" /></Link>}
        </div>
      </header>
      <main className="page"><Outlet /></main>
    </div>
  </div>
}
