import { useId } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeHighlight from 'rehype-highlight'
import { useTranslation } from 'react-i18next'
import MermaidDiagram from './MermaidDiagram'
import 'katex/dist/katex.min.css'

export default function MarkdownPreview({source,outline}: {source: string; outline: boolean}) {
  const {t} = useTranslation()
  const headings = Array.from(source.matchAll(/^(#{1,6})[ \t]+(.+)$/gm)).slice(0,80)
  const paneId = useId()
  return <div className="markdown-preview">
    {outline && headings.length > 0 && <nav className="outline" aria-label={t('editor.outline')}>
      {headings.map((entry,i) => <button className="plain" key={i} onClick={() => document.getElementById(paneId)?.querySelectorAll('h1,h2,h3,h4,h5,h6').item(i)?.scrollIntoView({block:'nearest'})}>{entry[2]}</button>)}
    </nav>}
    <article id={paneId} className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm,remarkMath]} rehypePlugins={[rehypeKatex,rehypeHighlight]} skipHtml components={{
        img: ({alt,src}) => src && /^\/api\/v1\/documents\/[a-f0-9]{32}\/preview$/.test(src)
          ? <img src={src} alt={alt ?? ''} loading="lazy" />
          : <span className="muted">[{alt || t('editor.externalImage')}]</span>,
        a: ({children,href}) => href && /^\/editor\/[a-f0-9]{32}$/.test(href)
          ? <a className="markdown-link" href={href}>{children}</a>
          : <span className="markdown-link">{children}</span>,
        code: ({className,children}) => className?.split(/\s+/).includes('language-mermaid') ? <MermaidDiagram source={String(children).trim()} /> : <code className={className}>{children}</code>,
      }}>{source}</ReactMarkdown>
    </article>
  </div>
}
