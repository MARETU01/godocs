import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import {unified} from 'unified'

type Node = {type:string; value?:string; alt?:string|null; lang?:string|null; children?:Node[]; position?:{start:{line:number}}}
type MarkdownChart =
  | {kind:'diagram'; line:number; source:string}
  | {kind:'table'; line:number; rows:number; columns:number; headers:string[]}

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath)
const chartLimit = 80

function cellText(node:Node):string {
  return node.value ?? node.alt ?? node.children?.map(cellText).join('') ?? ''
}

export function markdownCharts(text:string) {
  const charts:MarkdownChart[]=[]
  let total=0
  function visit(node:Node) {
    const line=node.position?.start.line ?? 1
    if (node.type==='code' && node.lang==='mermaid') {
      if (total++<chartLimit) charts.push({kind:'diagram',line,source:node.value?.trim() ?? ''})
    } else if (node.type==='table' && node.children) {
      if (total++<chartLimit) {
        const headers=node.children[0]?.children ?? []
        charts.push({kind:'table',line,rows:node.children.length-1,columns:headers.length,
          headers:headers.slice(0,20).map(cell=>cellText(cell).slice(0,160))})
      }
    } else node.children?.forEach(visit)
  }
  visit(parser.parse(text))
  return {charts,total}
}
