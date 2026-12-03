import { encloses, middle } from './pdf-layout-model'
import type { Box, TextSpan } from './pdf-layout-model'

export function ocrSpans(tsv: string, region: Box, scale: number, id: number, digital: TextSpan[]) {
  const spans: TextSpan[]=[]
  let low = 100
  for (const row of tsv.split(/\r?\n/u)) {
    const fields=row.split('\t')
    if (fields[0]!=='5' || fields.length<12 || !fields[11]?.trim()) continue
    const [px,py,pw,ph,confidence]=fields.slice(6,11).map(Number) as [number,number,number,number,number]
    if (![px,py,pw,ph,confidence].every(Number.isFinite) || pw<=0 || ph<=0 || confidence<0) continue
    const x=region.x+px/scale,y=region.y+py/scale,width=pw/scale,height=ph/scale
    const word=fields[11]!
    if (!encloses(region,x+width/2,y+height/2)) continue
    if (digital.some(span=>encloses(span,x+width/2,y+height*.52) ||
        encloses({x,y,width,height},middle(span),span.y+span.height*.5))) continue
    const cjk=/\p{Script=Han}/u.test(word)
    const size=Math.max(5,Math.min(72,height*(cjk ? 1.05 : 1.2)))
    spans.push({ x,y,width,height,baseline:y+height*.90,text:word,direction:'ltr',angle:0,eol:false,
      font:{source:'OCR',family:cjk ? 'SimSun' : 'Arial',size,bold:false,italic:false},
      ocrLine:[id,...fields.slice(2,5)].join(':') })
    low=Math.min(low,confidence)
    if (spans.length>22_000) throw new Error('limit')
  }
  return {spans,low}
}
