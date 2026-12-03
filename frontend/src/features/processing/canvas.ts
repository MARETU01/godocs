import { MAX_DIMENSION, MAX_OUTPUT, MAX_PIXELS } from './limits'

export function canvasFor(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 ||
      Math.max(width,height) > MAX_DIMENSION || width * height > MAX_PIXELS) throw new Error('limit')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export async function encodeCanvas(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg', quality = 0.9) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality))
  if (!blob || blob.type !== type) throw new Error('processing')
  if (blob.size > MAX_OUTPUT) throw new Error('limit')
  return new Uint8Array(await blob.arrayBuffer())
}
