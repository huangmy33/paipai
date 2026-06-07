import type { MentalOutlook, PlacedSticker } from '../types'
import { formatHistoryTime } from './date'
import { renderPlanetToBlob } from './exportPlanetImage'
import {
  CARTOON_WORD_STYLES,
  drawCartoonWord,
  ensureCartoonFontsLoaded,
  measureCartoonWord,
} from './cartoonFonts'
import {
  drawStickersOnCanvas,
  getShareStickerLayout,
} from './stickerCanvas'

export interface JournalShareInput {
  planetUrl: string
  moodNote: string
  journalPhotos: string[]
  outlook: MentalOutlook | null
  stickers: PlacedSticker[]
  starlightLevel?: number
  /** 记录创建时间 YYYY-MM-DDTHH:mm:ss */
  createdAt?: string
}

const EXPORT_SIZE = 1024

const STOP_WORDS = new Set([
  '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '上', '也', '很',
  '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这', '那', '今天',
  '觉得', '可以', '还是', '因为', '所以', '但是', '然后', '什么', '怎么', '已经', '他们',
  '我们', '这个', '那个', '一个', '一些', '还有', '就是', '如果', '虽然', '或者', '而且',
])

async function loadImage(src: string): Promise<HTMLImageElement> {
  if (src.startsWith('blob:') || src.startsWith('data:')) {
    const res = await fetch(src)
    if (!res.ok) throw new Error('图片加载失败')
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
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = src
  })
}

function extractWordCloud(text: string, tags: string[]): string[] {
  const seen = new Set<string>()
  const words: string[] = []

  const add = (w: string) => {
    const word = w.trim()
    if (word.length < 2 || STOP_WORDS.has(word) || seen.has(word)) return
    seen.add(word)
    words.push(word)
  }

  for (const tag of tags) add(tag)

  const segments = text.split(/[\s，。！？、；：,.!?;:\n]+/).filter(Boolean)
  for (const seg of segments) {
    const cjkRuns = seg.match(/[\u4e00-\u9fff]+/g) ?? []
    for (const run of cjkRuns) {
      if (run.length <= 5) add(run)
      else {
        for (let i = 0; i <= run.length - 2; i += 2) add(run.slice(i, i + 2))
      }
    }
    const en = seg.match(/[a-zA-Z]{2,}/g) ?? []
    for (const w of en) add(w.toLowerCase())
  }

  return words.slice(0, 14)
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  size: number,
  opacity = 1,
) {
  const scale = Math.max(size / img.width, size / img.height)
  const w = img.width * scale
  const h = img.height * scale
  const x = (size - w) / 2
  const y = (size - h) / 2
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.drawImage(img, x, y, w, h)
  ctx.restore()
}

function blurCanvas(source: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = source.width
  c.height = source.height
  const ctx = c.getContext('2d')
  if (!ctx) return source
  ctx.filter = `blur(${radius}px)`
  ctx.drawImage(source, 0, 0)
  return c
}

async function drawPhotoBackground(
  ctx: CanvasRenderingContext2D,
  photos: string[],
  size: number,
  outlook: MentalOutlook | null,
) {
  if (photos.length === 0) {
    const bg = ctx.createRadialGradient(size * 0.35, size * 0.3, 0, size * 0.5, size * 0.5, size * 0.75)
    bg.addColorStop(0, outlook?.colors.primary ?? '#2a3148')
    bg.addColorStop(0.5, '#1a1e28')
    bg.addColorStop(1, '#0d0f14')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, size, size)
    return
  }

  const images = await Promise.all(photos.slice(0, 4).map(loadImage))

  if (images.length === 1) {
    drawCoverImage(ctx, images[0], size, 0.95)
  } else {
    const cell = size / 2
    const positions = [
      [0, 0], [cell, 0], [0, cell], [cell, cell],
    ]
    images.forEach((img, i) => {
      const [ox, oy] = positions[i]
      const scale = Math.max(cell / img.width, cell / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.save()
      ctx.beginPath()
      ctx.rect(ox, oy, cell, cell)
      ctx.clip()
      ctx.drawImage(img, ox + (cell - w) / 2, oy + (cell - h) / 2, w, h)
      ctx.restore()
    })
  }

  const off = document.createElement('canvas')
  off.width = size
  off.height = size
  const offCtx = off.getContext('2d')
  if (offCtx) {
    offCtx.drawImage(ctx.canvas, 0, 0)
    const blurred = blurCanvas(off, photos.length === 1 ? 18 : 10)
    ctx.save()
    ctx.globalAlpha = 0.88
    ctx.drawImage(blurred, 0, 0)
    ctx.restore()
  }

  const edgeVeil = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.22,
    size * 0.5,
    size * 0.5,
    size * 0.72,
  )
  edgeVeil.addColorStop(0, 'rgba(8,10,18,0.08)')
  edgeVeil.addColorStop(0.55, 'rgba(8,10,18,0.35)')
  edgeVeil.addColorStop(1, 'rgba(8,10,18,0.62)')
  ctx.fillStyle = edgeVeil
  ctx.fillRect(0, 0, size, size)
}

function planetBounds(size: number) {
  const planetSize = size * 0.48
  const cx = size * 0.5
  const cy = size * 0.46
  return { cx, cy, planetSize, radius: planetSize * 0.52 }
}

interface PlanetVisualMetrics {
  normCx: number
  normCy: number
  normRadius: number
}

/** 根据不透明像素质心计算星球视觉中心（排除白色描边） */
function measurePlanetVisualMetrics(img: HTMLImageElement): PlanetVisualMetrics {
  const fallback: PlanetVisualMetrics = { normCx: 0.5, normCy: 0.5, normRadius: 0.42 }
  const srcW = img.naturalWidth
  const srcH = img.naturalHeight
  if (!srcW || !srcH) return fallback

  const sampleSize = 280
  const sampleW = sampleSize
  const sampleH = Math.round(sampleSize * (srcH / srcW))

  const canvas = document.createElement('canvas')
  canvas.width = sampleW
  canvas.height = sampleH
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return fallback

  ctx.drawImage(img, 0, 0, sampleW, sampleH)
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH)

  let sumX = 0
  let sumY = 0
  let sumWeight = 0
  const centroidPoints: { x: number; y: number }[] = []

  for (let y = 0; y < sampleH; y++) {
    for (let x = 0; x < sampleW; x++) {
      const i = (y * sampleW + x) * 4
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const alpha = data[i + 3]
      if (alpha < 48) continue
      if (r > 238 && g > 238 && b > 238) continue

      const weight = alpha / 255
      sumX += x * weight
      sumY += y * weight
      sumWeight += weight
      centroidPoints.push({ x, y })
    }
  }

  if (sumWeight <= 0) return fallback

  const centroidX = sumX / sumWeight
  const centroidY = sumY / sumWeight

  let maxDist = 0
  for (const point of centroidPoints) {
    const dist = Math.hypot(point.x - centroidX, point.y - centroidY)
    if (dist > maxDist) maxDist = dist
  }

  return {
    normCx: centroidX / sampleW,
    normCy: centroidY / sampleH,
    normRadius: Math.max(maxDist / sampleW, 0.28),
  }
}

function resolvePlanetDrawMetrics(
  img: HTMLImageElement,
  layoutCx: number,
  layoutCy: number,
  planetSize: number,
) {
  const visual = measurePlanetVisualMetrics(img)
  const drawX = layoutCx - visual.normCx * planetSize
  const drawY = layoutCy - visual.normCy * planetSize
  const planetRadius = visual.normRadius * planetSize
  const glowRadius = planetRadius * 1.12

  return {
    drawX,
    drawY,
    visualCx: layoutCx,
    visualCy: layoutCy,
    glowRadius,
    planetRadius,
  }
}

function wordCloudBounds(size: number) {
  return {
    top: 28,
    bottom: size - 58,
    left: 22,
    right: size - 22,
  }
}

function fitsWordBox(
  x: number,
  y: number,
  w: number,
  h: number,
  bounds: ReturnType<typeof wordCloudBounds>,
): boolean {
  return (
    x >= bounds.left &&
    y >= bounds.top &&
    x + w <= bounds.right &&
    y + h <= bounds.bottom
  )
}

function drawWordCloud(
  ctx: CanvasRenderingContext2D,
  words: string[],
  cx: number,
  cy: number,
  planetRadius: number,
  size: number,
) {
  if (words.length === 0) return

  const bounds = wordCloudBounds(size)
  const innerR = planetRadius + size * 0.05
  const outerR = size * 0.41
  const placed: { x: number; y: number; w: number; h: number }[] = []

  words.forEach((word, i) => {
    const style = CARTOON_WORD_STYLES[i % CARTOON_WORD_STYLES.length]
    const baseSize = 32 + (i % 4) * 3
    const { width: w, height: h } = measureCartoonWord(ctx, word, style, baseSize)

    const baseAngle = (i / words.length) * Math.PI * 2 - Math.PI / 2
    const ring = i % 2 === 0 ? innerR : innerR + (outerR - innerR) * 0.5
    const angleJitter = ((i * 17) % 7 - 3) * 0.04

    let placedOk = false
    for (let attempt = 0; attempt < 32; attempt++) {
      const angle = baseAngle + angleJitter + attempt * 0.07
      const dist = ring + attempt * 3
      const sinA = Math.sin(angle)
      const cosA = Math.cos(angle)
      const verticalScale = sinA > 0.25 ? 0.68 : sinA < -0.25 ? 0.76 : 0.84
      const px = cx + cosA * dist
      const py = cy + sinA * dist * verticalScale
      const x = px - w / 2
      const y = py - h / 2

      if (!fitsWordBox(x, y, w, h, bounds)) continue

      const dx = px - cx
      const dy = py - cy
      if (Math.sqrt(dx * dx + dy * dy) < planetRadius + 20) continue

      if (placed.some((p) => !(x + w < p.x - 4 || x > p.x + p.w + 4 || y + h < p.y - 4 || y > p.y + p.h + 4))) {
        continue
      }

      placed.push({ x, y, w, h })
      drawCartoonWord(ctx, word, px, py, style, baseSize)
      placedOk = true
      break
    }

    if (!placedOk) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const angle = baseAngle + attempt * 0.15
        const dist = outerR - attempt * 8
        const sinA = Math.sin(angle)
        const px = cx + Math.cos(angle) * dist
        const py = cy + sinA * dist * (sinA > 0 ? 0.65 : 0.8)
        const x = px - w / 2
        const y = py - h / 2
        if (!fitsWordBox(x, y, w, h, bounds)) continue
        drawCartoonWord(ctx, word, px, py, style, baseSize)
        break
      }
    }
  })
}

function drawPlanetGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  outlook: MentalOutlook | null,
  starlightLevel: number,
) {
  if (!outlook) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const boost = Math.min(starlightLevel, 20)
  const layers = [
    { r: radius * 0.75, color: outlook.colors.glow, a: 0.5 },
    { r: radius * (0.6 + boost * 0.012), color: 'rgba(255,210,130,0.3)', a: 0.3 + boost * 0.02 },
  ]
  for (const layer of layers) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, layer.r)
    g.addColorStop(0, layer.color)
    g.addColorStop(0.55, layer.color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.globalAlpha = layer.a
    ctx.beginPath()
    ctx.arc(cx, cy, layer.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** 溶图式合成：日记配图作背景 + 词云 + 心情文字 + 原星球 + 贴纸 */
export async function renderJournalShareBlob(input: JournalShareInput): Promise<Blob> {
  try {
    const { planetUrl, moodNote, journalPhotos, outlook, stickers, starlightLevel = 0 } = input
    const size = EXPORT_SIZE
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('无法创建画布')

    await ensureCartoonFontsLoaded()
    await drawPhotoBackground(ctx, journalPhotos, size, outlook)

    const { cx, cy, planetSize } = planetBounds(size)
    const tags = outlook?.tags ?? []
    const words = extractWordCloud(moodNote, tags)

    const planetImg = await loadImage(planetUrl)
    const metrics = resolvePlanetDrawMetrics(planetImg, cx, cy, planetSize)

    drawWordCloud(ctx, words, metrics.visualCx, metrics.visualCy, metrics.planetRadius, size)

    drawPlanetGlow(ctx, metrics.visualCx, metrics.visualCy, metrics.glowRadius, outlook, starlightLevel)

    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 0
    ctx.drawImage(planetImg, metrics.drawX, metrics.drawY, planetSize, planetSize)
    ctx.restore()

    const stickerLayout = getShareStickerLayout(
      size,
      planetSize / size,
      metrics.visualCx,
      metrics.visualCy,
    )
    drawStickersOnCanvas(ctx, stickers, stickerLayout)

    if (outlook) {
      const timeLabel = input.createdAt ? formatHistoryTime(input.createdAt) : ''
      const watermark = timeLabel
        ? `拍拍星球 · ${outlook.mood} · 心情 ${outlook.moodIndex} · ${timeLabel}`
        : `拍拍星球 · ${outlook.mood} · 心情 ${outlook.moodIndex}`
      ctx.save()
      ctx.font = '400 18px "PingFang SC", "Microsoft YaHei", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillStyle = 'rgba(255,255,255,0.42)'
      ctx.shadowColor = 'rgba(0,0,0,0.45)'
      ctx.shadowBlur = 4
      ctx.fillText(watermark, size / 2, size - 28)
      ctx.restore()
    }

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('图片生成失败'))),
        'image/png',
      )
    })
  } catch (err) {
    console.warn('分享图合成失败，回退星球导出', err)
    return renderPlanetToBlob({
      planetUrl: input.planetUrl,
      stickers: input.stickers,
      outlook: input.outlook,
      starlightLevel: input.starlightLevel,
    })
  }
}
