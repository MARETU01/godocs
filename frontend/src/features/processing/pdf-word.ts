import { strToU8, zipSync } from 'fflate'
import { checkOutput, xml } from './files'
import { MAX_OUTPUT } from './limits'
import { bottom, middle, right } from './pdf-layout-model'
import type { Block, ImageBlock, Paragraph, PDFPageLayout, Run, TableBlock } from './pdf-layout-model'

const wordNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageNS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const twips = (points: number) => Math.round(points*20)
const emu = (points: number) => Math.round(points*12700)
const attr = (value: string) => xml(value).replaceAll('"','&quot;')
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const defaultFont = 'Times New Roman'
const emptyParagraph = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>'

function runXML({text,font,rise,lineBreak,pageBreak}: Run) {
  const family = attr(font.family)
  const size = Math.max(4,Math.min(1000,Math.round(font.size*2)))
  const color = font.color && /^[0-9a-f]{6}$/iu.test(font.color) ? '<w:color w:val="'+font.color+'"/>' : ''
  return '<w:r><w:rPr><w:rFonts w:ascii="'+family+'" w:hAnsi="'+family+'" w:eastAsia="'+family+'" w:cs="'+family+'"/>'+
    '<w:b w:val="'+Number(font.bold)+'"/><w:i w:val="'+Number(font.italic)+'"/>'+color+
    '<w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/>'+
    (font.underline ? '<w:u w:val="single"/>' : '')+
    (rise ? '<w:vertAlign w:val="'+rise+'"/>' : '')+'</w:rPr>'+
    (pageBreak ? '<w:br w:type="page"/>' : lineBreak ? '<w:br/>' : '')+'<w:t xml:space="preserve">'+xml(text)+'</w:t></w:r>'
}

function spacing(before: number, line: number) {
  return '<w:spacing w:before="'+Math.max(0,twips(before))+'" w:after="0" w:line="'+Math.max(20,twips(line))+'" w:lineRule="exact"/>'
}

function paragraphXML(block: Paragraph, x: number, width: number, before: number, allowWrapSlack = false) {
  let left = Math.max(0, block.x-x), rightIndent = 0
  if (block.align === 'center') {
    const offset = (middle(block)-x-width/2)*2
    left = Math.max(0,offset)
    rightIndent = Math.max(0,-offset)
  } else if (block.align === 'right') {
    left = 0
    rightIndent = Math.max(0,x+width-right(block))
  } else if (allowWrapSlack && block.align === 'left' && block.lineCount>1) {
    // A line that nearly fills the area can wrap because of font or twip
    // rounding in Word even though it fit on the source PDF.
    const slack=Math.max(1,(block.runs[0]?.font.size ?? 12)*.28)
    rightIndent=-Math.max(0,right(block)+slack-x-width)
  }
  const indent = '<w:ind w:left="'+twips(left)+'" w:right="'+twips(rightIndent)+'"'+
    (block.firstLine < 0 ? ' w:hanging="'+twips(-block.firstLine)+'"' : ' w:firstLine="'+twips(block.firstLine)+'"')+'/>'
  const style = block.heading ? '<w:pStyle w:val="Heading'+block.heading+'"/>' : ''
  return '<w:p><w:pPr>'+style+'<w:widowControl w:val="0"/>'+
    (block.rtl ? '<w:bidi/>' : '')+spacing(before,block.lineHeight)+indent+
    '<w:jc w:val="'+block.align+'"/></w:pPr>'+block.runs.map(runXML).join('')+'</w:p>'
}

function blockTop(block: Block) {
  if (block.kind!=='paragraph') return block.y
  // An exact Word line box contains leading as well as glyph ascent. Using
  // the ink bounding box as its top accumulates extra leading at each paragraph.
  const font=block.runs[0]?.font.size ?? 12
  return Math.max(0,block.firstBaseline-block.lineHeight*.7-font*.13)
}

function blockHeight(block: Block) {
  return block.kind==='paragraph' ? block.lineHeight*block.lineCount : block.height
}

function firstBlockTop(page: PDFPageLayout) {
  const first=page.columns.flatMap(column=>column.blocks[0] ? [blockTop(column.blocks[0])] : [])
  return first.length ? Math.min(...first) : page.top
}

function continuation(page: PDFPageLayout, next: PDFPageLayout|undefined) {
  if (!next || page.sourceNumber===undefined || next.sourceNumber!==page.sourceNumber+1 ||
      page.columns.length!==1 || next.columns.length!==1 || page.trailing?.length || next.trailing?.length ||
      Math.abs(page.width-next.width)>.5 || Math.abs(page.height-next.height)>.5 ||
      Math.abs(page.left-next.left)>2 || Math.abs(page.right-next.right)>3) return
  const a=page.columns[0]!, b=next.columns[0]!
  const tail=a.blocks.at(-1), head=b.blocks[0]
  if (tail?.kind!=='paragraph' || head?.kind!=='paragraph' || tail.heading || head.heading ||
      tail.align!=='left' || head.align!=='left' || tail.rtl || head.rtl ||
      tail.lineCount<2 || head.lineCount<2 || Math.abs(head.firstLine)>1 ||
      Math.abs(tail.x-head.x)>2 || tail.lastLineWidth<a.width*.82 ||
      page.height-tail.lastBaseline>page.height*.16 || head.firstBaseline>next.height*.18 ||
      Math.abs(tail.lineHeight-head.lineHeight)>1 ||
      /[.!?。！？:;]["'’”)]*$/u.test(tail.runs.map(run=>run.text).join('').trimEnd())) return
  const last=tail.runs.at(-1), first=head.runs[0]
  if (!last || !first || last.font.family!==first.font.family || Math.abs(last.font.size-first.font.size)>.5 ||
      last.font.bold!==first.font.bold || last.font.italic!==first.font.italic ||
      firstBlockTop(next)>firstBlockTop(page)+1 || firstBlockTop(page)-firstBlockTop(next)>12) return
  return {tail,head}
}

function joinedParagraph(tail: Paragraph, head: Paragraph): Paragraph {
  const runs=tail.runs.map(run=>({...run}))
  const last=runs.at(-1)!
  const first=head.runs[0]!
  if (!/[-\u2010\u2011\s]$/u.test(last.text) && !/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(first.text)) last.text+=' '
  return {...tail,width:Math.max(tail.width,head.width),runs:[...runs,...head.runs.map((run,index)=>index ? run : {...run,pageBreak:true})]}
}

function tableXML(table: TableBlock, left: number) {
  const borders = table.borders ? '<w:tblBorders>'+['top','left','bottom','right','insideH','insideV']
    .map(edge=>'<w:'+edge+' w:val="single" w:sz="4" w:color="555555"/>').join('')+'</w:tblBorders>' : ''
  const width = table.columns.reduce((sum,value)=>sum+value,0)
  const rows = table.rows.map((row,rowIndex)=>{
    let index=0
    let x=table.x
    const cells = row.map(cell=>{
      const w=table.columns.slice(index,index+cell.span).reduce((sum,value)=>sum+value,0)
      const contents=cell.paragraphs.map(p=>paragraphXML(p,x,w,0)).join('')
      index+=cell.span
      x+=w
      return '<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="'+twips(w)+'"/>'+
        (cell.span>1 ? '<w:gridSpan w:val="'+cell.span+'"/>' : '')+
        (cell.merge ? '<w:vMerge w:val="'+cell.merge+'"/>' : '')+
        '</w:tcPr>'+(contents || emptyParagraph)+'</w:tc>'
    }).join('')
    return '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="'+twips(table.rowHeights[rowIndex] ?? 14)+
      '" w:hRule="atLeast"/></w:trPr>'+cells+'</w:tr>'
  }).join('')
  return '<w:tbl><w:tblPr><w:tblW w:type="dxa" w:w="'+twips(width)+'"/><w:tblInd w:type="dxa" w:w="'+
    Math.max(0,twips(table.x-left))+'"/>'+borders+'<w:tblLayout w:type="fixed"/>'+
    '<w:tblCellMar><w:top w:type="dxa" w:w="25"/><w:left w:type="dxa" w:w="25"/>'+
    '<w:bottom w:type="dxa" w:w="25"/><w:right w:type="dxa" w:w="25"/></w:tblCellMar></w:tblPr><w:tblGrid>'+
    table.columns.map(value=>'<w:gridCol w:w="'+twips(value)+'"/>').join('')+'</w:tblGrid>'+rows+'</w:tbl>'
}

function section(page: PDFPageLayout, type: 'nextPage' | 'continuous', columns: PDFPageLayout['columns'], footer?: {id:string; distance:number}) {
  const colMarkup = columns.length === 2 ? '<w:cols w:num="2" w:equalWidth="0">'+columns.map((column,index)=>
    '<w:col w:w="'+twips(column.width)+'" w:space="'+Math.max(0,twips(index ? 0 : columns[1]!.x-column.x-column.width))+'"/>'
  ).join('')+'</w:cols>' : '<w:cols w:num="1"/>'
  return '<w:sectPr>'+(footer ? '<w:footerReference w:type="default" r:id="'+footer.id+'"/>' : '')+
    '<w:type w:val="'+type+'"/><w:pgSz w:w="'+twips(page.width)+'" w:h="'+twips(page.height)+'"'+
    (page.width>page.height ? ' w:orient="landscape"' : '')+'/><w:pgMar w:top="'+twips(page.top)+'" w:right="'+twips(page.right)+
    '" w:bottom="'+twips(page.bottom)+'" w:left="'+twips(page.left)+'" w:header="0" w:footer="'+twips(footer?.distance ?? 0)+
    '" w:gutter="0"/>'+colMarkup+'</w:sectPr>'
}

export function wordLayout(pages: PDFPageLayout[], pictures = false) {
  const media: Record<string,Uint8Array> = {}
  const relationships = ['styles','settings','fontTable'].map(name=>
    '<Relationship Id="'+name+'" Type="'+relNS+'/'+name+'" Target="'+name+'.xml"/>')
  const footers: Record<string,string> = {}
  const fonts = new Set([defaultFont])
  let imageCount=0
  let budget=0
  function picture(image: ImageBlock, left: number, before: number) {
    const n = ++imageCount
    const name = 'image'+n+'.'+image.extension
    media['word/media/'+name]=image.bytes
    budget+=image.bytes.byteLength
    if (budget>MAX_OUTPUT-256*1024) throw new Error('limit')
    relationships.push('<Relationship Id="image'+n+'" Type="'+relNS+'/image" Target="media/'+name+'"/>')
    const width=emu(image.width),height=emu(image.height)
    const placement=pictures
      ? '<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="0" locked="0" layoutInCell="0" allowOverlap="1">'+
        '<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>'+emu(image.x)+
        '</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>'+emu(image.y)+
        '</wp:posOffset></wp:positionV>'
      : '<wp:inline distT="0" distB="0" distL="0" distR="0">'
    const imageParagraph=pictures ? spacing(0,1) : spacing(before,image.height+.1)+'<w:ind w:left="'+Math.max(0,twips(image.x-left))+'"/>'
    return '<w:p><w:pPr>'+imageParagraph+'</w:pPr><w:r><w:drawing>'+placement+'<wp:extent cx="'+width+
      '" cy="'+height+'"/>'+(pictures ? '<wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>' : '')+
      '<wp:docPr id="'+n+'" name="'+name+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'+
      '<pic:pic><pic:nvPicPr><pic:cNvPr id="'+n+'" name="'+name+'"/><pic:cNvPicPr/></pic:nvPicPr>'+
      '<pic:blipFill><a:blip r:embed="image'+n+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+width+'" cy="'+height+
      '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>'+
      '</a:graphicData></a:graphic>'+(pictures ? '</wp:anchor>' : '</wp:inline>')+'</w:drawing></w:r></w:p>'
  }
  function blockXML(block: Block,x: number,width: number,before: number) {
    if (block.kind==='image') return picture(block,x,before)
    const ps = block.kind==='paragraph' ? [block] : block.rows.flatMap(row=>row.flatMap(cell=>cell.paragraphs))
    for (const p of ps) for (const run of p.runs) fonts.add(run.font.family)
    if (block.kind==='table') return (before>=1 ? '<w:p><w:pPr>'+spacing(0,before)+'</w:pPr></w:p>' : '')+tableXML(block,x)
    return paragraphXML(block,x,width,before,true)
  }
  function boundary(properties: string) {
    return '<w:p><w:pPr>'+spacing(0,1)+properties+'</w:pPr></w:p>'
  }
  function pageFooter(page: PDFPageLayout, index: number) {
    const content=page.trailing ?? []
    const id=content.length ? 'footer'+(index+1) : 'footerEmpty'
    let cursor=content[0]?.y ?? page.height
    let paragraphs=''
    for(const block of content){
      paragraphs+=blockXML(block,page.left,page.width-page.left-page.right,block.y-cursor)
      cursor=Math.max(cursor,bottom(block),block.y+block.lineHeight)
    }
    if (!Object.hasOwn(footers,'word/'+id+'.xml')) {
      relationships.push('<Relationship Id="'+id+'" Type="'+relNS+'/footer" Target="'+id+'.xml"/>')
      footers['word/'+id+'.xml']='<w:ftr xmlns:w="'+wordNS+'">'+(paragraphs || emptyParagraph)+'</w:ftr>'
    }
    return {id,distance:Math.max(0,page.height-cursor)}
  }
  const sections: string[] = []
  function flow(blocks: Block[], x: number, width: number, cursor: number, joined?: {tail:Paragraph;head:Paragraph}) {
    for (const block of blocks) {
      const top=blockTop(block)
      const output=joined && block===joined.tail ? joinedParagraph(joined.tail,joined.head) : block
      sections.push(blockXML(output,x,width,top-cursor))
      cursor=Math.max(cursor,top)+blockHeight(block)
    }
    return cursor
  }
  let finalSection=''
  const hasFooters=pages.some(page=>page.trailing?.length)
  for (let i=0;i<pages.length;i++) {
    const source=pages[i]!
    const next=pages[i+1]
    const joined=continuation(source,next)
    const page={...source,top:joined ? firstBlockTop(next!) : firstBlockTop(source),
      bottom:joined ? Math.min(source.bottom,next!.bottom) : source.bottom}
    const columns = page.columns.slice()
    const footer=hasFooters ? pageFooter(page,i) : undefined
    let origin = page.top
    if (columns.length===3) {
      const heading=columns.shift()!
      origin=flow(heading.blocks,heading.x,heading.width,origin)
      sections.push(boundary(section(page,'nextPage',[heading],footer)))
    }
    // A continuous section lets full-width material sit above two editable
    // Word columns, with a column break preserving the source reading order.
    for (const [j,column] of columns.entries()) {
      if (j) sections.push('<w:p><w:pPr>'+spacing(0,1)+'</w:pPr><w:r><w:br w:type="column"/></w:r></w:p>')
      flow(column.blocks,column.x,column.width,origin,joined)
    }
    if (!columns.some(column=>column.blocks.length)) sections.push(emptyParagraph)
    if (joined) {
      const lastColumn=next!.columns[0]!
      flow(lastColumn.blocks.slice(1),lastColumn.x,lastColumn.width,page.top+blockHeight(joined.head))
      i++
    }
    const props=section(page,page.columns.length===3 ? 'continuous' : 'nextPage',columns,footer)
    if (i===pages.length-1) finalSection=props
    else sections.push(boundary(props))
  }
  const document='<w:document xmlns:w="'+wordNS+'" xmlns:r="'+relNS+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"'+
    ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'+
    sections.join('')+finalSection+'</w:body></w:document>'
  const normal='<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>'+
    '<w:pPr>'+spacing(0,pictures ? 1 : 14)+'</w:pPr><w:rPr><w:rFonts w:ascii="'+defaultFont+'" w:hAnsi="'+defaultFont+
    '"/><w:sz w:val="'+(pictures?'2':'24')+'"/></w:rPr></w:style>'
  const styles='<w:styles xmlns:w="'+wordNS+'">'+normal+Array.from({length:6},(_,i)=>
    '<w:style w:type="paragraph" w:styleId="Heading'+(i+1)+'"><w:name w:val="heading '+(i+1)+
    '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:outlineLvl w:val="'+i+'"/></w:pPr></w:style>'
  ).join('')+'</w:styles>'
  const contentTypes = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>'+
    ['document','styles','settings','fontTable'].map(name=>'<Override PartName="/word/'+name+
    '.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.'+
    (name==='document'?'document.main':name)+'+xml"/>').join('')+
    Object.keys(footers).map(name=>'<Override PartName="/'+name+
      '" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>').join('')+'</Types>'
  const parts: Record<string,Uint8Array> = {...media}
  const alternate:Record<string,string> = {
    'Times New Roman':'Liberation Serif',Arial:'Liberation Sans',Calibri:'Carlito',Cambria:'Caladea',
    'Courier New':'Liberation Mono',SimSun:'Noto Serif CJK SC',SimHei:'Noto Sans CJK SC',DengXian:'Noto Sans CJK SC',
  }
  const markup: Record<string,string> = {
    '[Content_Types].xml':contentTypes,
    '_rels/.rels':'<Relationships xmlns="'+packageNS+'"><Relationship Id="document" Type="'+relNS+
      '/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml':document,
    'word/styles.xml':styles,
    'word/settings.xml':'<w:settings xmlns:w="'+wordNS+'"><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>',
    'word/fontTable.xml':'<w:fonts xmlns:w="'+wordNS+'">'+[...fonts].map(font=>'<w:font w:name="'+attr(font)+'">'+
      (typeof alternate[font]==='string' ? '<w:altName w:val="'+attr(alternate[font])+'"/>' : '')+'</w:font>').join('')+'</w:fonts>',
    'word/_rels/document.xml.rels':'<Relationships xmlns="'+packageNS+'">'+relationships.join('')+'</Relationships>',
    ...footers,
  }
  for (const [name,source] of Object.entries(markup)) {
    const bytes=strToU8(xmlHeader+source)
    budget+=bytes.byteLength
    if (budget>MAX_OUTPUT-128*1024) throw new Error('limit')
    parts[name]=bytes
  }
  return checkOutput(zipSync(parts,{level:1}),'output.docx')
}
