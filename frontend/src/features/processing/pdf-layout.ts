import { bottom, bounds, encloses, median, middle, right } from './pdf-layout-model'
import type { Block, Box, PageInput, Paragraph, PDFPageLayout, Run, TableBlock, TableCell, TextLine, TextSpan } from './pdf-layout-model'

const near = (a: number, b: number, tolerance = 4) => Math.abs(a-b) <= tolerance
const text = (runs: Run[]) => runs.map(run => run.text).join('')
const eastAsian = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u
const tightBefore = /^[,.;:!?%)\]}\u3001\u3002\uff0c\uff01\uff1f]/u
const tightAfter = /[(\[{]$/u

function wordGap(left: TextSpan, next: TextSpan, rtl: boolean) {
  const end = left.text.at(-1) ?? '', start = next.text[0] ?? ''
  if (!end || !start || /\s/u.test(end+start)) return ''
  if (left.ocrLine && left.ocrLine===next.ocrLine) return eastAsian.test(end+start) ? '' : ' '
  const gap = rtl ? left.x - right(next) : next.x - right(left)
  const em = Math.min(left.font.size, next.font.size)
  if (gap < em * 0.6 && (eastAsian.test(end) && eastAsian.test(start) || tightBefore.test(start) || tightAfter.test(end))) return ''
  if (gap < em * 0.26 && eastAsian.test(end+start)) return ''
  if (gap < em * 0.32 && (/[-\u2010\u2011]$/u.test(end) || /^[-\u2010\u2011]/u.test(start))) return ''
  const glyph = Math.min(left.width / Math.max(1, left.text.length), next.width / Math.max(1, next.text.length))
  return gap > Math.max(em * 0.15, glyph * 0.28) ? ' ' : ''
}

function makeLine(spans: TextSpan[]): TextLine {
  const rtl = spans.filter(span => span.direction === 'rtl').length > spans.length / 2
  if (rtl) spans.reverse()
  const main = spans.reduce((a,b) => b.font.size > a.font.size ? b : a)
  const box = bounds(spans)
  const runs: Run[] = []
  let stretchedSpaces = 0
  for (const [i, span] of spans.entries()) {
    const delta = main.baseline - span.baseline
    const rise = !span.ocrLine && span.font.size < main.font.size * 0.83 && Math.abs(delta) > main.font.size * 0.14
      ? delta > 0 ? 'superscript' : 'subscript' : undefined
    const gap = i && !rise && !runs.at(-1)?.rise ? wordGap(spans[i-1]!, span, rtl) : ''
    if (!span.ocrLine && (!span.text.trim() && span.width > span.font.size*.34 ||
        gap && (rtl ? spans[i-1]!.x-right(span) : span.x-right(spans[i-1]!)) > span.font.size*.34)) stretchedSpaces++
    // Keep a recovered word space outside a superscript run.
    if (gap) runs.at(-1)!.text += gap
    runs.push({ text: span.text, font: span.font, rise })
  }
  if (runs.length) {
    runs[0]!.text = runs[0]!.text.trimStart()
    runs.at(-1)!.text = runs.at(-1)!.text.trimEnd()
  }
  return { ...box, runs, baseline:main.baseline, size:main.font.size, direction:rtl ? 'rtl' : 'ltr',
    structure: spans.find(span => span.structure)?.structure, ocrLine: main.ocrLine, stretchedSpaces }
}

export function textLines(input: TextSpan[]) {
  const bands: { base: TextSpan; spans: TextSpan[] }[] = []
  for (const span of input.filter(item => item.text.trim() || item.width > 0).sort((a,b) => a.baseline-b.baseline || a.x-b.x)) {
    const band = bands.slice(-4).reverse().find(({base}) =>
      span.ocrLine && base.ocrLine ? span.ocrLine === base.ocrLine :
        Math.abs(span.angle-base.angle) < 0.12 && near(span.baseline, base.baseline,
          Math.max(span.font.size, base.font.size) * (Math.min(span.font.size, base.font.size) < Math.max(span.font.size, base.font.size)*0.83 ? 0.52 : 0.24)))
    if (band) {
      band.spans.push(span)
      if (span.font.size > band.base.font.size) band.base = span
    } else bands.push({ base:span, spans:[span] })
  }
  const lines: TextLine[] = []
  for (const band of bands) {
    let segment: TextSpan[] = []
    let edge = -Infinity
    for (const span of band.spans.sort((a,b) => a.x-b.x)) {
      if (segment.length && span.x-edge > Math.max(20, band.base.font.size*1.7)) {
        lines.push(makeLine(segment))
        segment = []
        edge = -Infinity
      }
      segment.push(span)
      edge = Math.max(edge, right(span))
    }
    if (segment.length) lines.push(makeLine(segment))
  }
  return lines.filter(line => text(line.runs).trim()).sort((a,b) => a.baseline-b.baseline || a.x-b.x)
}

function paragraph(lines: TextLine[], lane: Box, body: number): Paragraph {
  const first = lines[0]!, last = lines.at(-1)!
  const box = bounds(lines)
  const continuation = lines[1] ?? first
  const firstLine = near(first.x, continuation.x, 2) ? 0 : first.x-continuation.x
  const tag = /^H([1-6])?$/u.exec(first.structure?.role ?? '')
  const heading = tag ? Number(tag[1] ?? 1) :
    lines.length <= 2 && (first.runs[0]?.font.bold && first.size >= body * 1.12 || first.size >= body * 1.45)
      ? first.size >= body * 1.65 ? 1 : 2 : undefined
  const center = lines.every(line => near(middle(line), middle(lane), Math.max(5, lane.width*.018)))
  const filled = lines.slice(0,-1).filter((line, index) => near(right(line), right(lane), 9) &&
    near(line.x, index ? continuation.x : first.x, 5))
  const justified = lines.length >= 2 && filled.length === lines.length-1 &&
    box.width >= lane.width*.7 && (filled.length>=2 || first.stretchedSpaces>=2) &&
    (right(last) < right(lane)-7 || lines.length >= 3)
  const alignedRight = lines.every(line => near(right(line), right(lane), 8)) && box.width < lane.width*.89
  const align = justified ? 'both' : center && (box.width < lane.width*.91 || heading) ? 'center' :
    alignedRight ? 'right' : 'left'
  const runs: Run[] = []
  for (const [index,line] of lines.entries()) {
    const previous = runs.at(-1), next = line.runs[0]
    if (previous && next && !/[-\u2010\u2011\s]$/u.test(previous.text) &&
        !tightBefore.test(next.text) && !eastAsian.test((previous.text.at(-1) ?? '')+(next.text[0] ?? ''))) previous.text += ' '
    // Keep source wraps inside the editable paragraph. Rewrapping by a
    // different font renderer can add an entire line to a nearly full page.
    runs.push(...line.runs.map((run,i) => ({ ...run, lineBreak:index>0 && i===0 })))
  }
  const lineHeight = median(lines.slice(1).map((line, i) => line.baseline-lines[i]!.baseline), first.size*1.14)
  return { ...box, x:align === 'left' || align === 'both' ? continuation.x : box.x, kind:'paragraph',
    align, firstLine:align === 'left' || align === 'both' ? firstLine : 0, lineHeight, runs, heading, rtl:first.direction === 'rtl',
    firstBaseline:first.baseline,lastBaseline:last.baseline,lineCount:lines.length,lastLineWidth:last.width,structure:first.structure }
}

function paragraphs(lines: TextLine[], lane: Box, body: number) {
  const result: Paragraph[] = []
  let group: TextLine[] = []
  for (const line of lines) {
    const last = group.at(-1)
    const first = group[0]
    if (last && first) {
      const spacing = line.baseline-last.baseline
      const tagged = line.structure && last.structure
      const sameTag = tagged && line.structure?.order === last.structure?.order
      const sameOCR = line.ocrLine && last.ocrLine && line.ocrLine.split(':').slice(0,-1).join(':') === last.ocrLine.split(':').slice(0,-1).join(':')
      const sameFlow = near(last.x, line.x, 4) ||
        group.length === 1 && Math.abs(first.x-line.x) <= body*2.5 ||
        near(middle(last),middle(line),5) || near(right(last),right(line),5)
      const previousShort = right(last) < right(lane)-body*3 &&
        !near(middle(last), middle(lane), 7) && !/[-\u2010\u2011]$/u.test(text(last.runs))
      const changesStyle = !near(last.size,line.size,Math.max(1,body*.12)) ||
        last.runs[0]?.font.bold !== line.runs[0]?.font.bold
      if (spacing < body*.65 || spacing > Math.max(last.size,line.size)*1.63 ||
          !sameTag && (!sameOCR && (tagged || !sameFlow || previousShort && /[.!?。！？]$/u.test(text(last.runs))) || changesStyle)) {
        result.push(paragraph(group, lane, body))
        group = []
      }
    }
    group.push(line)
  }
  if (group.length) result.push(paragraph(group,lane,body))
  return result
}

function uniqueEdges(values: number[]) {
  const edges: number[] = []
  for (const value of values.sort((a,b) => a-b)) if (!edges.length || !near(value,edges.at(-1)!,2)) edges.push(value)
  return edges
}

function ruledTables(rules: Box[], spans: TextSpan[], body: number): TableBlock[] {
  const horizontal = rules.filter(rule => rule.height <= 2 && rule.width >= body*2)
  const vertical = rules.filter(rule => rule.width <= 2 && rule.height >= body*.9)
  const seen = new Set<Box>()
  const tables: TableBlock[] = []
  // Intersect rule components first so a nearby underline or a second table does
  // not add phantom grid lines to an otherwise rectangular table.
  for (const start of horizontal) {
    if (seen.has(start)) continue
    const connected: Box[] = [start]
    seen.add(start)
    for (const rule of connected) {
      const isHorizontal = rule.width > rule.height
      for (const other of isHorizontal ? vertical : horizontal) {
        if (seen.has(other)) continue
        const h = isHorizontal ? rule : other, v = isHorizontal ? other : rule
        if (v.x >= h.x-2 && v.x <= right(h)+2 && h.y >= v.y-2 && h.y <= bottom(v)+2) {
          connected.push(other)
          seen.add(other)
        }
      }
    }
    const h = connected.filter(rule => rule.width > rule.height), v = connected.filter(rule => rule.height > rule.width)
    const xs = uniqueEdges(v.map(rule => rule.x)), ys = uniqueEdges(h.map(rule => rule.y))
    if (xs.length < 3 || ys.length < 3 || xs.length > 25 || ys.length > 61) continue
    const x = xs[0]!, y = ys[0]!, width = xs.at(-1)!-x, height = ys.at(-1)!-y
    const box = {x,y,width,height}
    const contained = spans.filter(span => encloses(box,middle(span),span.baseline-1))
    if (contained.length < 3) continue
    const rows: TableCell[][] = []
    for (let row=0; row<ys.length-1; row++) {
      const cells: TableCell[] = []
      for (let col=0; col<xs.length-1;) {
        const top = ys[row]!, end = ys[row+1]!
        const left = xs[col]!
        let stop = col+1
        while (stop < xs.length-1 && !v.some(line => near(line.x,xs[stop]!,2) && line.y <= top+2 && bottom(line) >= end-2)) stop++
        const cell = {x:left,y:top,width:xs[stop]!-left,height:end-top}
        const contents = contained.filter(span => encloses(cell,middle(span),span.baseline-1))
        const crossing = row > 0 && !h.some(line => near(line.y,top,2) && line.x <= left+2 && right(line) >= right(cell)-2)
        const startMerge = row < ys.length-2 && !h.some(line => near(line.y,end,2) && line.x <= left+2 && right(line) >= right(cell)-2)
        cells.push({ span:stop-col, paragraphs:paragraphs(textLines(contents),cell,body),
          merge:crossing ? 'continue' : startMerge ? 'restart' : undefined })
        col = stop
      }
      rows.push(cells)
    }
    tables.push({ ...box, kind:'table', columns:xs.slice(1).map((edge,index)=>edge-xs[index]!), rows,
      rowHeights:ys.slice(1).map((edge,index)=>edge-ys[index]!), borders:true })
  }
  return tables
}

function borderlessTables(lines: TextLine[], body: number): TableBlock[] {
  const rows: TextLine[][] = []
  for (const line of lines) {
    const last = rows.at(-1)
    if (last && near(last[0]!.baseline,line.baseline,body*.28)) last.push(line)
    else rows.push([line])
  }
  const tables: TableBlock[] = []
  for (let i=0; i<rows.length; i++) {
    const first = rows[i]!.sort((a,b)=>a.x-b.x)
    if (first.length < 3 || first.length > 12 || first.some(line=>line.width>body*16)) continue
    const group = [first]
    while (i+1<rows.length) {
      const next = rows[i+1]!.sort((a,b)=>a.x-b.x)
      if (next.length !== first.length || next[0]!.baseline-group.at(-1)![0]!.baseline > body*2.35 ||
          !next.every((line,j)=>line.width<=body*16 && near(line.x,first[j]!.x,5))) break
      group.push(next)
      i++
    }
    if (group.length < 3 || group.some(row=>row.some(line=>text(line.runs).trim().split(/\s/u).length>7)) ||
        group.filter(row=>row.some(line=>/\p{Decimal_Number}/u.test(text(line.runs)))).length<2) continue
    const box = bounds(group.flat())
    const columns = first.map((line,j)=>(first[j+1]?.x ?? right(box)+body/2)-line.x)
    tables.push({ ...box, kind:'table', columns, borders:false, rowHeights:group.map((row,i)=>
      group[i+1] ? group[i+1]![0]!.baseline-row[0]!.baseline : row[0]!.size*1.2), rows:group.map(row=>row.map((line,j)=>({
      span:1, paragraphs:[paragraph([line],{...line,width:columns[j]!},body)],
    }))) })
  }
  return tables
}

export function analyzePage(input: PageInput): PDFPageLayout {
  const body = median(input.spans.filter(span => span.text.trim().length > 5).map(span => span.font.size),
    median(input.spans.map(span=>span.font.size), 12))
  const ruled = ruledTables(input.rules,input.spans,body)
  const outside = input.spans.filter(span=>!ruled.some(table=>encloses(table,middle(span),span.baseline-1)))
  for (const span of outside) {
    if (input.rules.some(rule=>rule.height<=1.6 && near(rule.y,span.baseline+span.font.size*.15,2) &&
        rule.x<=span.x+1.5 && right(rule)>=right(span)-1.5 && rule.width<=span.width+9)) span.font.underline = true
  }
  const lines = textLines(outside)
  const borderless = borderlessTables(lines,body)
  const bodyLines = lines.filter(line=>!borderless.some(table=>encloses(table,middle(line),line.baseline-1)))
  const figures = [...input.images,...ruled,...borderless]
  const measured = [...bodyLines,...figures]
  const content = measured.length ? bounds(measured) : {x:54,y:54,width:Math.max(1,input.width-108),height:1}
  const left = Math.max(0, Math.min(content.x, input.width*.16))
  const centered = bodyLines.filter(line => near(middle(line),input.width/2,2) && line.width<input.width*.75)
  const measuredRight = centered.length>=3 && centered.length*2>bodyLines.length && figures.length===0 &&
    right(content)<=input.width-left+2 ? left : input.width-right(content)
  const rightMargin = Math.max(0, Math.min(measuredRight,input.width*.16))
  const lane = {x:left,y:0,width:Math.max(1,input.width-left-rightMargin),height:input.height}
  const mid = input.width/2
  const first = bodyLines.filter(line=>right(line)<=mid-5)
  const second = bodyLines.filter(line=>line.x>=mid+5)
  const isTwo = first.length>=3 && second.length>=3 && first.length+second.length>=bodyLines.length*.76 &&
    Math.min(bottom(bounds(first)),bottom(bounds(second)))-Math.max(bounds(first).y,bounds(second).y)>body*2 &&
    first.some(line=>line.width>input.width*.19) && second.some(line=>line.width>input.width*.19)
  const blocks = (items: TextLine[], area: Box, other: Block[]) => {
    const logical=paragraphs(items,area,body)
    if (!other.length && logical.length && logical.every(p=>p.structure)) {
      return logical.sort((a,b)=>a.structure!.order-b.structure!.order)
    }
    return [...logical,...other].sort((a,b)=>a.y-b.y || a.x-b.x)
  }
  let columns = [{ x:lane.x,width:lane.width,blocks:blocks(bodyLines,lane,figures) }]
  let trailing: Paragraph[]|undefined
  if (isTwo) {
    const split = Math.min(...second.map(line=>line.x))
    const edge = Math.max(...first.map(line=>right(line)))
    const a = {...lane,width:Math.max(1,edge-left)}
    const b = {...lane,x:split,width:Math.max(1,right(lane)-split)}
    const crosses = bodyLines.filter(line=>!first.includes(line)&&!second.includes(line))
    const fullWidth = figures.filter(figure=>figure.x<edge && right(figure)>split)
    const columnBottom = Math.max(bottom(bounds(first)),bottom(bounds(second)))
    const footerEdge=Math.max(columnBottom,input.height*.75)
    const leading = blocks(crosses.filter(line=>line.y<footerEdge),lane,fullWidth)
    trailing = paragraphs(crosses.filter(line=>line.y>=footerEdge),lane,body)
    columns = [
      ...(leading.length ? [{ x:lane.x,width:lane.width,blocks:leading }] : []),
      {x:a.x,width:a.width,blocks:blocks(first,a,figures.filter(figure=>!fullWidth.includes(figure)&&middle(figure)<mid))},
      {x:b.x,width:b.width,blocks:blocks(second,b,figures.filter(figure=>!fullWidth.includes(figure)&&middle(figure)>=mid))},
    ]
  }
  return { width:input.width,height:input.height,rotation:input.rotation,sourceNumber:input.sourceNumber,left,right:rightMargin,
    top:Math.max(0,Math.min(input.height-1,content.y)),
    bottom:Math.max(0,Math.min(input.height*.1,input.height-bottom(content)-15)),columns,trailing }
}

export function layoutText(page: PDFPageLayout) {
  return [...page.columns.map(column=>column.blocks),page.trailing ?? []].map(blocks=>blocks.map(block=>block.kind==='paragraph' ? text(block.runs) :
    block.kind==='table' ? block.rows.map(row=>row.map(cell=>cell.paragraphs.map(p=>text(p.runs)).join(' ')).join('\t')).join('\n') : '')
    .filter(Boolean).join('\n')).filter(Boolean).join('\n')
}
