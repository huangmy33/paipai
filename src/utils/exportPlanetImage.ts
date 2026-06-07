import type { MentalOutlook, PlacedSticker } from '../types'
import { drawStickersOnCanvas, getShareStickerLayout } from './stickerCanvas'

const EXPORT_SIZE = 1024
const PLANET_RATIO = 0.88

export interface ExportPlanetOptions {
  planetUrl: string
  stickers: PlacedSticker[]
  outlook: MentalOutlook | null
  starlightLevel?: number
  filename?: string
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  if (src.startsWith('blob:') || src.startsWith('data:')) {
    const res = await fetch(src)
    if (!res.ok) throw new Error('星球图片加载失败')
    const blob = await res.blob()
    const objectUrl = URL.createObjectURL(blob)
    try {
      return await loadImageElement(objectUrl, false)
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  }

  try {
    return await loadImageElement(src, false)
  } catch {
    return await loadImageElement(src, true)
  }
}

function loadImageElement(src: string, crossOrigin: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (crossOrigin) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('星球图片加载失败'))
    img.src = src
  })
}

function drawStarfield(ctx: CanvasRenderingContext2D, size: number) {
  const bg = ctx.createRadialGradient(
    size * 0.5,
    size * 0.42,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.75,
  )
  bg.addColorStop(0, '#2a3148')
  bg.addColorStop(0.55, '#1a1e28')
  bg.addColorStop(1, '#12151c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  for (let i = 0; i < 48; i++) {
    const x = ((i * 73) % 97) / 97 * size
    const y = ((i * 41) % 89) / 89 * size
    const r = (i % 3) * 0.4 + 0.6
    ctx.fillStyle = `rgba(255,255,255,${0.15 + (i % 5) * 0.08})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  outlook: MentalOutlook | null,
  starlightLevel: number,
) {
  if (!outlook) return
  const haloBoost = Math.min(starlightLevel, 20)
  const base = outlook.colors.glow

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const layers = [
    { r: radius * 0.72, color: base, a: 0.55 },
    { r: radius * (0.55 + haloBoost * 0.012), color: 'rgba(255,210,130,0.35)', a: 0.35 + haloBoost * 0.02 },
  ]
  if (haloBoost >= 8) {
    layers.push({
      r: radius * (0.85 + haloBoost * 0.015),
      color: 'rgba(255,190,100,0.25)',
      a: 0.2 + haloBoost * 0.015,
    })
  }
  for (const layer of layers) {
    const g = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, layer.r)
    g.addColorStop(0, layer.color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.globalAlpha = layer.a
    ctx.beginPath()
    ctx.arc(cx, cy, layer.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  size: number,
  outlook: MentalOutlook | null,
) {
  if (!outlook) return
  const text = `拍拍星球 · ${outlook.mood} · 心情 ${outlook.moodIndex}`
  ctx.save()
  ctx.font = '500 22px "Segoe UI", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.shadowColor = 'rgba(0,0,0,0.6)'
  ctx.shadowBlur = 8
  ctx.fillText(text, size / 2, size - 28)
  ctx.restore()
}

export async function renderPlanetToBlob(options: ExportPlanetOptions): Promise<Blob> {
  const { planetUrl, stickers, outlook, starlightLevel = 0 } = options
  const size = EXPORT_SIZE
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建导出画布')

  const cx = size / 2
  const cy = size / 2
  const planetSize = size * PLANET_RATIO

  drawStarfield(ctx, size)

  const planetImg = await loadImage(planetUrl)

  drawGlow(ctx, cx, cy, planetSize * 0.62, outlook, starlightLevel)

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 28
  ctx.shadowOffsetY = 10
  ctx.drawImage(
    planetImg,
    cx - planetSize / 2,
    cy - planetSize / 2,
    planetSize,
    planetSize,
  )
  ctx.restore()

  drawStickersOnCanvas(ctx, stickers, getShareStickerLayout(size, PLANET_RATIO))

  drawWatermark(ctx, size, outlook)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片导出失败'))),
      'image/png',
    )
  })
}

export function downloadPlanetBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function copyPlanetBlobToClipboard(blob: Blob): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('当前浏览器不支持复制图片到剪贴板')
  }

  await navigator.clipboard.write([
    new ClipboardItem({
      'image/png': Promise.resolve(blob),
    }),
  ])
}

export function defaultPlanetFilename(exportKey?: string): string {
  if (!exportKey) return `拍拍星球-${Date.now()}.png`
  const safe = exportKey.replace('T', '-').replace(/:/g, '')
  return `拍拍星球-${safe}.png`
}
