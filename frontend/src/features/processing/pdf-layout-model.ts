export interface Box { x: number; y: number; width: number; height: number }
export interface FontStyle {
  family: string; source: string; size: number; bold: boolean; italic: boolean; color?: string; underline?: boolean
}
export interface Structure { role: string; order: number }
export interface TextSpan extends Box {
  text: string; baseline: number; angle: number; direction: string; eol: boolean; font: FontStyle
  structure?: Structure; ocrLine?: string
}
export interface Run { text: string; font: FontStyle; rise?: 'superscript' | 'subscript'; lineBreak?: boolean; pageBreak?: boolean }
export interface TextLine extends Box {
  baseline: number; size: number; runs: Run[]; direction: string; structure?: Structure; ocrLine?: string
  stretchedSpaces: number
}
export interface Paragraph extends Box {
  kind: 'paragraph'; runs: Run[]; align: 'left' | 'center' | 'right' | 'both'
  firstLine: number; lineHeight: number; heading?: number; rtl?: boolean
  firstBaseline: number; lastBaseline: number; lineCount: number; lastLineWidth: number
  structure?: Structure
}
export interface ImageBlock extends Box { kind: 'image'; bytes: Uint8Array<ArrayBuffer>; extension: 'png' | 'jpg' }
export interface TableCell { paragraphs: Paragraph[]; span: number; merge?: 'restart' | 'continue' }
export interface TableBlock extends Box { kind: 'table'; columns: number[]; rows: TableCell[][]; rowHeights: number[]; borders: boolean }
export interface PageGeometry { width: number; height: number; rotation: number; sourceNumber?: number }
export interface PageInput extends PageGeometry { spans: TextSpan[]; images: ImageBlock[]; rules: Box[] }
export type Block = Paragraph | ImageBlock | TableBlock
export interface PDFPageLayout extends PageGeometry {
  left: number; right: number; top: number; bottom: number; columns: { x: number; width: number; blocks: Block[] }[]
  trailing?: Paragraph[]
}

export const right = (box: Box) => box.x + box.width
export const bottom = (box: Box) => box.y + box.height
export const middle = (box: Box) => box.x + box.width / 2
export const encloses = (box: Box, x: number, y: number) =>
  x >= box.x && x <= right(box) && y >= box.y && y <= bottom(box)

export function bounds(boxes: Box[]): Box {
  let x = Infinity, y = Infinity, endX = -Infinity, endY = -Infinity
  for (const box of boxes) {
    x = Math.min(x, box.x)
    y = Math.min(y, box.y)
    endX = Math.max(endX, right(box))
    endY = Math.max(endY, bottom(box))
  }
  return { x, y, width: endX - x, height: endY - y }
}

export function median(values: number[], fallback: number) {
  return values.sort((a,b) => a-b)[Math.floor(values.length / 2)] ?? fallback
}
