import { describe, expect, it } from 'vitest'
import { strFromU8, unzipSync } from 'fflate'
import { analyzePage, layoutText, textLines } from './pdf-layout'
import { wordLayout } from './pdf-word'
import type { PageInput, TextSpan } from './pdf-layout-model'

const font={source:'TimesNewRomanPSMT',family:'Times New Roman',size:12,bold:false,italic:false}
const span=(text:string,x:number,baseline:number,width:number):TextSpan=>({
  text,x,y:baseline-10,width,height:12,baseline,angle:0,direction:'ltr',eol:false,font:{...font},
})
const page=(spans:TextSpan[],rules:PageInput['rules']=[]):PageInput=>({
  width:595,height:842,rotation:0,images:[],rules,spans,
})

describe('PDF layout reconstruction',()=>{
  it('keeps glyph fragments, mathematical signs and Chinese together using their positions',()=>{
    const items=[
      span('forecas',72,90,34),span('t',106.25,90,4),span('1,1',113.25,90,15),
      span('88',128.4,90,12),span('Out-',143.5,90,22),span('of-',165.7,90,13),
      span('Sample',178.8,90,34),span('−2.5%',216,90,29),
      span('中',250,90,12),span('文',262.4,90,12),
    ]
    expect(textLines(items)[0]?.runs.map(run=>run.text).join('')).toBe('forecast 1,188 Out-of-Sample −2.5% 中文')
  })

  it('uses tagged reading order for paragraphs while keeping visible position data',()=>{
    const later={...span('Read this second',72,110,82),structure:{role:'P',order:2}}
    const earlier={...span('Read this first',72,170,73),structure:{role:'H2',order:1}}
    const output=analyzePage(page([later,earlier]))
    expect(layoutText(output)).toBe('Read this first\nRead this second')
    expect(output.columns[0]?.blocks[0]).toMatchObject({kind:'paragraph',heading:2,y:160})
  })

  it('models a merged header and separate grid cells',()=>{
    const output=analyzePage(page([span('Header',75,107,39),span('A',75,135,8),span('12',176,135,12)],[
      {x:70,y:90,width:200,height:0},{x:70,y:115,width:200,height:0},{x:70,y:142,width:200,height:0},
      {x:70,y:90,width:0,height:52},{x:170,y:115,width:0,height:27},{x:270,y:90,width:0,height:52},
    ]))
    const table=output.columns[0]?.blocks[0]
    expect(table?.kind).toBe('table')
    if (table?.kind!=='table') throw new Error('missing table')
    expect(table.rows.map(row=>row.map(cell=>cell.span))).toEqual([[2],[1,1]])
    expect(layoutText(output)).toBe('Header\nA\t12')
  })

  it('requires repeating numeric cells to recognize a borderless grid',()=>{
    const labels=['Metric','Source','Value','Orders','Survey','48','Books','Archive','91']
    const grid=labels.map((value,i)=>span(value,72+i%3*105,100+Math.floor(i/3)*17,25))
    expect(analyzePage(page(grid)).columns[0]?.blocks[0]).toMatchObject({kind:'table',borders:false})
    const prose=grid.map(item=>({...item,text:'Unrelated column prose'}))
    expect(analyzePage(page(prose)).columns.flatMap(column=>column.blocks).every(block=>block.kind==='paragraph')).toBeTruthy()
  })

  it('keeps ragged two-line text left-aligned and preserves the editable wrap',()=>{
    const output=analyzePage(page([
      span('A source note that nearly fills the text area',90,701,413),
      span('continues here.',90,720,67),
    ]))
    const block=output.columns[0]?.blocks[0]
    expect(block).toMatchObject({kind:'paragraph',align:'left',lineCount:2,firstBaseline:701,lastBaseline:720})
    const xml=strFromU8(unzipSync(wordLayout([output]))['word/document.xml']!)
    expect(xml).toContain('<w:br/>')
    expect(xml.match(/<w:p>/g)).toHaveLength(1)
  })

  it('keeps the original page break inside an editable continuation on adjacent source pages',()=>{
    const first=analyzePage({...page([
      {...span('Discussion',90,93,55),font:{...font,size:14,bold:true}},
      span('This paragraph starts here',111,716,374),
      span('then continues across the lower part',90,734,405),
      span('and reaches the end of the page',90,752,398),
    ]),sourceNumber:2})
    const following=analyzePage({...page([
      span('before continuing on this page',90,88,405),
      span('and ending with this sentence.',90,106,370),
    ]),sourceNumber:3})
    const xml=strFromU8(unzipSync(wordLayout([first,following]))['word/document.xml']!)
    expect(xml.match(/<w:sectPr>/g)).toHaveLength(1)
    expect(xml).toMatch(/<w:p>(?:(?!<\/w:p>).)*reaches the end(?:(?!<\/w:p>).)*<w:br w:type="page"\/>(?:(?!<\/w:p>).)*continuing on this page/u)
    const skipped=strFromU8(unzipSync(wordLayout([first,{...following,sourceNumber:4}]))['word/document.xml']!)
    expect(skipped).not.toContain('<w:br w:type="page"/>')
    expect(skipped.match(/<w:sectPr>/g)).toHaveLength(2)
  })
})
