import {useMemo, useState} from 'react'
import {useTranslation} from 'react-i18next'
import MermaidDiagram from '../editors/MermaidDiagram'
import type {ChartSource} from './chartSource'
import {markdownCharts} from './markdownCharts'

export default function ChartDetails({id,source,name,supported}: {id:string;source?:ChartSource;name?:string;supported:boolean}) {
  const {t} = useTranslation()
  const [expanded,setExpanded] = useState<string>()
  const summary=useMemo(()=>source?.kind==='markdown' ? markdownCharts(source.text) : undefined,[source])
  const size=(rows:number,columns:number)=>t('workbench.chartSize',{
    rows:t('workbench.chartRows',{count:rows}),columns:t('workbench.chartColumns',{count:columns}),
  })
  return <aside id={id} className="workspace-explorer chart-sidebar" aria-label={t('workbench.charts')}>
    <header className="explorer-header"><h2>{t('workbench.charts')}</h2></header>
    {name && <p className="chart-document" title={name}>{name}</p>}
    {!source && <p className="explorer-empty muted">{t(supported ? 'loading' : 'workbench.chartsHint')}</p>}
    {source?.kind==='csv' && <section className="chart-detail">
      <h3>{t('csv.table')}</h3>
      <p>{source.invalidRow ? t('csv.invalidRow',{row:source.invalidRow}) :
        size(source.rows,source.columns)}</p>
    </section>}
    {summary && summary.total===0 && <p className="explorer-empty muted">{t('workbench.chartsEmpty')}</p>}
    {summary && summary.charts.map(chart=>{
      const key=chart.kind+':'+chart.line
      return <details className="chart-detail" key={key} open={key===expanded} onToggle={event=>{
        if (event.currentTarget.open) setExpanded(key)
        else setExpanded(current=>current===key ? undefined : current)
      }}>
        <summary><span>{t(chart.kind==='diagram' ? 'editor.diagram' : 'workbench.markdownTable')}</span>
          <small>{t('workbench.chartLine',{line:chart.line})}</small></summary>
        {chart.kind==='diagram' && expanded===key && <>
          <MermaidDiagram source={chart.source}/>
          <pre aria-label={t('editor.source')}>{chart.source.slice(0,16000)}</pre>
        </>}
        {chart.kind==='table' && <>
          <p>{size(chart.rows,chart.columns)}</p>
          <p className="muted">{chart.headers.filter(Boolean).join(' · ')}{chart.columns>chart.headers.length ? ' …' : ''}</p>
        </>}
      </details>
    })}
    {summary && summary.total>summary.charts.length && <p className="explorer-empty muted">
      {t('workbench.chartLimit',{shown:summary.charts.length,total:summary.total})}</p>}
  </aside>
}
