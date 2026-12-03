import { ArrowRight, ArrowUpRight, Clock3, FilePlus2, Files, FolderOpen, HardDrive, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert, FileIcon, Loading, useOperationLabel } from '../components/common'
import { quickTools } from '../config/features'
import { useWorkspace } from '../contexts/workspace'
import { documents } from '../services/api'
import type { Document } from '../services/api'
import { defaultProvider } from '../features/processing/providers'

export default function Home() {
  const { t, i18n } = useTranslation()
  const label = useOperationLabel()
  const { caps, capError, revision, strategy } = useWorkspace()
  const [recent, setRecent] = useState<Document[]>([])
  const [recentFailure, setRecentFailure] = useState(false)

  useEffect(() => {
    const control = new AbortController()
    void documents({ recent: true, limit: 5 }, control.signal).then(data => { setRecent(data.items); setRecentFailure(false) }).catch(() => { if (!control.signal.aborted) setRecentFailure(true) })
    return () => control.abort()
  }, [revision])

  return <>
    <section className="welcome">
      <div className="welcome-copy">
        <h1>{t('home.title')}</h1>
        <p>{t('home.description')}</p>
        <div className="button-row">
          <Link to="/documents?upload=1" className="button primary"><Upload size={17} />{t('upload.title')}</Link>
          <Link to="/documents?create=1" className="button"><FilePlus2 size={17} />{t('documents.create')}</Link>
        </div>
      </div>
      <div className="document-art" aria-hidden="true">
        <div className="paper paper-back" /><div className="paper paper-middle" />
        <div className="paper paper-front"><FileIcon size={28} format="docx" /><div /><div /><div /></div>
        <div className="art-accent"><ArrowRight size={24} /></div>
      </div>
    </section>
    <section className="section">
      <div className="section-heading"><div><h2>{t('home.tools')}</h2><p className="muted">{t('home.toolDescription')}</p></div><Link className="text-link" to="/convert">{t('home.allTools')} <ArrowRight size={16} /></Link></div>
      <Alert code={capError} />
      {!caps && !capError && <Loading />}
      {caps && <div className="tool-grid">
        {quickTools.map(tool => {
          const operation = caps.operations.find(op => op.id === tool.id)
          if (!operation) return null
          return <Link className="tool-card" key={tool.id} to={tool.route + '?op=' + tool.id}>
            <div className="tool-top"><span className={'tool-icon ' + tool.color}><FileIcon format={tool.from} /></span><ArrowUpRight size={17} className="tool-arrow" /></div>
            <h3>{label(operation)}</h3>
            <p className="muted">{t('toolHint.' + tool.id)}</p>
            {!defaultProvider(operation,strategy)?.available && <span className="status muted-status">{t('tools.engineRequired')}</span>}
          </Link>
        })}
      </div>}
    </section>
    <section className="section">
      <div className="section-heading"><div><h2>{t('home.recent')}</h2><p className="muted">{t('home.recentDescription')}</p></div><Link className="text-link" to="/documents">{t('nav.documents')} <ArrowRight size={16} /></Link></div>
      <div className="panel recent-panel">
        {recentFailure ? <Alert code="network" /> : recent.length ? recent.map(doc => <Link key={doc.id} className="recent-row" to={'/editor/' + doc.id}>
          <span className="file-icon"><FileIcon format={doc.format} size={17} /></span><strong>{doc.name}</strong><time>{doc.opened && new Date(doc.opened).toLocaleDateString(i18n.language)}</time><ArrowUpRight size={15} />
        </Link>) : <div className="empty"><span className="tool-icon neutral"><Clock3 size={20} /></span><div><strong>{t('home.noRecent')}</strong><p>{t('home.noRecentDescription')}</p></div><FolderOpen size={26} className="empty-decoration" /></div>}
      </div>
    </section>
    <footer className="page-footer"><span><HardDrive size={15} />{t('shell.local')}</span><span><Files size={15} />{t('brand')}</span></footer>
  </>
}
