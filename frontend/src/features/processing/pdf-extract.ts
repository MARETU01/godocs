import { AnnotationMode, OPS, Util } from 'pdfjs-dist'
import type { PDFPageProxy } from 'pdfjs-dist'
import type { StructTreeNode } from 'pdfjs-dist/types/src/display/api'
import { bottom, encloses, middle, right } from './pdf-layout-model'
import type { Box, FontStyle, Structure, TextSpan } from './pdf-layout-model'
import { MAX_TEXT } from './limits'

const MAX_OPERATORS = 300_000
const MAX_SPANS = 22_000
const MAX_RULES = 512
const MAX_REGIONS = 64
const identity = [1,0,0,1,0,0]

const fontNames: [RegExp,string][] = [
  [/^times(?:newroman)?(?:ps|mt|regular|bold|italic|roman|$)/iu,'Times New Roman'],
  [/^(arial|helvetica)/iu,'Arial'],
  [/^calibri/iu,'Calibri'], [/^cambria/iu,'Cambria'],
  [/^(simsun|nsimsun|宋体|中易宋体|stsong|songti)/iu,'SimSun'],
  [/^(simhei|黑体|stheiti|heiti)/iu,'SimHei'],
  [/^(dengxian|等线)/iu,'DengXian'],
  [/^(couriernew|courier)/iu,'Courier New'],
]

function nativeFont(page: PDFPageProxy, key: string, fallback: string, size: number): FontStyle {
  const resource = page.commonObjs.has(key) ? page.commonObjs.get(key) as {
    name?: string; bold?: boolean; italic?: boolean; black?: boolean; cssFontInfo?: { fontFamily?: string; fontWeight?: number; italicAngle?: number }
  } : undefined
  const source = (resource?.name ?? resource?.cssFontInfo?.fontFamily ?? fallback).slice(0,120).replace(/^[A-Z]{6}\+/u,'')
  const nameless = /^(serif|sans-serif|monospace|g_d\d+_f\d+)$/u.test(source)
  const family = fontNames.find(([match])=>match.test(source.replace(/\s/gu,'')))?.[1] ??
    (nameless ? source==='serif' ? 'Times New Roman' : source==='monospace' ? 'Courier New' : 'Arial' :
      source.replace(/[-,](?:regular|roman|bolditalic|boldoblique|italic|oblique|bold|medium|light)(?:mt)?$/iu,''))
  return { source,family:family || 'Arial',size,
    bold:Boolean(resource?.bold || resource?.black || (resource?.cssFontInfo?.fontWeight ?? 0)>=600 || /bold|black|heavy|demi/iu.test(source)),
    italic:Boolean(resource?.italic || resource?.cssFontInfo?.italicAngle || /oblique|italic/iu.test(source)) }
}

function transformBox(matrix: number[], coords: number[]): Box {
  const target = [Infinity,Infinity,-Infinity,-Infinity]
  Util.axialAlignedBoundingBox(coords,matrix,target)
  const [x0,y0,x1,y1] = target as [number,number,number,number]
  return { x:x0,y:y0,width:x1-x0,height:y1-y0 }
}

function clipped(box: Box, page: Box) {
  const x=Math.max(page.x,box.x), y=Math.max(page.y,box.y)
  const width=Math.min(right(box),right(page))-x, height=Math.min(bottom(box),bottom(page))-y
  return [x,y,width,height].every(Number.isFinite) && width>0 && height>0 ? {x,y,width,height} : undefined
}

function drawingGeometry(page: Box, view: number[], ops: Awaited<ReturnType<PDFPageProxy['getOperatorList']>>) {
  if (ops.fnArray.length>MAX_OPERATORS) throw new Error('limit')
  const rules: Box[]=[]
  const regions: Box[]=[]
  const graphics: Box[]=[]
  const painted: {text:string;color?:string}[]=[]
  let ink:string|undefined
  let matrix=identity
  const saved: {matrix:number[];ink:string|undefined}[]=[]
  function image(transform=matrix) {
    const box=clipped(transformBox(Util.transform(view,transform),[0,0,1,1]),page)
    if (box && box.width>=8 && box.height>=8 && regions.length<MAX_REGIONS) regions.push(box)
  }
  for (let i=0;i<ops.fnArray.length;i++) {
    const op=ops.fnArray[i], args=ops.argsArray[i] as unknown[]|null
    if (op===OPS.save || op===OPS.paintFormXObjectBegin || op===OPS.beginGroup) {
      saved.push({matrix,ink})
      const transform=op===OPS.paintFormXObjectBegin ? args?.[0] :
        op===OPS.beginGroup ? (args?.[0] as {matrix?:number[]}|undefined)?.matrix : undefined
      if (Array.isArray(transform)) matrix=Util.transform(matrix,transform)
    } else if (op===OPS.restore || op===OPS.paintFormXObjectEnd || op===OPS.endGroup) {
      const state=saved.pop()
      if (state) ({matrix,ink}=state)
    } else if (op===OPS.transform && args?.length===6) matrix=Util.transform(matrix,args as number[])
    else if (op===OPS.setFillRGBColor) {
      const color=args?.[0]
      ink=typeof color==='string' && /^#[0-9a-f]{6}$/iu.test(color) ? color.slice(1) : undefined
    } else if (op===OPS.showText && Array.isArray(args?.[0]) && painted.length<MAX_SPANS) {
      const value=(args[0] as (number|{unicode?:string}|null)[]).map(glyph=>typeof glyph==='object' ? glyph?.unicode ?? '' : '').join('').replace(/\s/gu,'')
      if (value) painted.push({text:value.normalize('NFKC'),color:ink})
    } else if (op===OPS.paintImageXObject || op===OPS.paintInlineImageXObject || op===OPS.paintImageMaskXObject) image()
    else if (op===OPS.paintImageXObjectRepeat && args?.length===4) {
      const positions=args[3] as ArrayLike<number>
      for (let j=0;j+1<positions.length && regions.length<MAX_REGIONS;j+=2) {
        image(Util.transform(matrix,[Number(args[1]),0,0,Number(args[2]),positions[j]!,positions[j+1]!]))
      }
    } else if (op===OPS.constructPath && args?.[2]) {
      const raw=transformBox(Util.transform(view,matrix),Array.from(args[2] as ArrayLike<number>))
      if (raw.width>=8 && raw.height<=2 || raw.height>=8 && raw.width<=2) {
        if (rules.length<MAX_RULES) rules.push(raw)
      } else if ((args[0]===OPS.stroke || args[0]===OPS.closeStroke) && raw.width>=12 && raw.height>=12 && rules.length+4<=MAX_RULES) {
        // PDF.js compresses a rectangle into one constructPath instruction.
        const path=(args[1] as ArrayLike<ArrayLike<number>>)?.[0]
        if (path && isAxisRectangle(path)) {
          rules.push({...raw,height:0},{...raw,y:bottom(raw),height:0},{...raw,width:0},{...raw,x:right(raw),width:0})
        } else if (graphics.length<MAX_REGIONS) {
          const crop=clipped(raw,page)
          if (crop) graphics.push(crop)
        }
      } else if (graphics.length<MAX_REGIONS && raw.width>=12 && raw.height>=12 &&
                 raw.width*raw.height<page.width*page.height*.75) {
        const crop=clipped(raw,page)
        if (crop) graphics.push(crop)
      }
    }
  }
  return {rules,regions,graphics,painted}
}

function isAxisRectangle(path: ArrayLike<number>) {
  // PDF.js DrawOPS moveTo=0, lineTo=1, closePath=4. Reject compound paths.
  if (path.length!==13 || path[0]!==0 || path[3]!==1 || path[6]!==1 || path[9]!==1 || path[12]!==4) return false
  const points=[[path[1],path[2]],[path[4],path[5]],[path[7],path[8]],[path[10],path[11]]]
  return points.every((p,i)=>p[0]===points[(i+1)%4]![0] || p[1]===points[(i+1)%4]![1])
}

function structureMap(tree: StructTreeNode|null) {
  const entries=new Map<string,Structure>()
  if (!tree) return entries
  const stack=[{node:tree,structure:undefined as Structure|undefined}]
  let order=0
  while (stack.length && order<MAX_SPANS) {
    const {node,structure:parent}=stack.pop()!
    order++
    const structure=/^(H[1-6]?|P|LI|Caption|TD|TH)$/u.test(node.role) ? { role:node.role,order } : parent
    for (let index=node.children.length-1;index>=0;index--) {
      const child=node.children[index]!
      if ('role' in child) stack.push({node:child,structure})
      else if (structure && 'id' in child && typeof child.id==='string') entries.set(child.id,structure)
    }
  }
  return entries
}

export async function extractPage(page: PDFPageProxy, signal: AbortSignal) {
  const viewport=page.getViewport({scale:1})
  const box={x:0,y:0,width:viewport.width,height:viewport.height}
  if (![box.width,box.height].every(value=>Number.isFinite(value)&&value>=12&&value<=3000)) throw new Error('limit')
  const [operations,tree]=await Promise.all([
    page.getOperatorList({annotationMode:AnnotationMode.DISABLE}),
    page.getStructTree().catch(()=>null),
  ])
  signal.throwIfAborted()
  const {rules,regions,graphics,painted}=drawingGeometry(box,viewport.transform,operations)
  const tags=structureMap(tree)
  const reader=page.streamTextContent({includeMarkedContent:true,disableNormalization:true}).getReader()
  const cancel=()=>{ void reader.cancel().catch(()=>{}) }
  const active: (Structure|undefined)[]=[]
  const spans: TextSpan[]=[]
  let length=0,paint=0,used=0
  signal.addEventListener('abort',cancel,{once:true})
  try {
    for (;;) {
      signal.throwIfAborted()
      const {done,value}=await reader.read()
      if (done) break
      const content=value as Awaited<ReturnType<PDFPageProxy['getTextContent']>>
      for (const item of content.items) {
        if (!('str' in item)) {
          if (item.type==='endMarkedContent') active.pop()
          else active.push('id' in item && typeof item.id==='string' ? tags.get(item.id) : active.at(-1))
          continue
        }
        if (!item.str) continue
        length+=item.str.length
        if (length>MAX_TEXT || spans.length>=MAX_SPANS) throw new Error('limit')
        const m=Util.transform(viewport.transform,item.transform)
        const size=Math.hypot(m[2]!,m[3]!)
        if (!Number.isFinite(size) || size<1 || size>400 || !Number.isFinite(item.width)) continue
        const font=nativeFont(page,item.fontName,content.styles[item.fontName]?.fontFamily ?? 'sans-serif',size)
        const baseline=m[5]!
        const width=Math.abs(item.width)*viewport.scale*page.userUnit
        const height=size
        const angle=Math.atan2(m[1]!,m[0]!)
        const advance=Math.hypot(m[0]!,m[1]!)
        const geom=transformBox([m[0]!/advance,m[1]!/advance,m[2]!/size,m[3]!/size,m[4]!,baseline],[0,-.18*height,width,.82*height])
        const bounds=clipped({ ...geom,height:Math.max(geom.height,0.1),width:Math.max(geom.width,.1) },box)
        if (!bounds) continue
        // Match the glyph stream for paint colour, keeping PDF.js Unicode and
        // coordinates as the authority for text, including ligatures and bidi.
        const target=item.str.replace(/\s/gu,'').normalize('NFKC')
        if (target) {
          for (let look=paint;look<Math.min(paint+12,painted.length);look++) {
            let collected='',at=look
            const offset=look===paint ? used : 0
            while (at<Math.min(look+24,painted.length) && collected.length<target.length) {
              collected+=painted[at]!.text.slice(at===look ? offset : 0)
              at++
            }
            if (!collected.startsWith(target)) continue
            font.color=painted[look]!.color
            const trailing=collected.length-target.length
            paint=trailing ? at-1 : at
            used=trailing ? painted[paint]!.text.length-trailing : 0
            break
          }
        }
        spans.push({...bounds,text:item.str,font,baseline,direction:item.dir,angle,eol:item.hasEOL,
          structure:active.at(-1)})
      }
    }
  } finally {
    signal.removeEventListener('abort',cancel)
    await reader.cancel().catch(()=>{})
    reader.releaseLock()
  }
  const withoutText=graphics.filter(region=>!spans.some(span=>encloses(region,middle(span),span.baseline-1)))
  return {width:box.width,height:box.height,rotation:viewport.rotation,spans,rules,regions,graphics:withoutText,length}
}
