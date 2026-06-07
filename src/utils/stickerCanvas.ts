import type { PlacedSticker } from '../types'

/** UI 中星球占 frame 的 88%（与 PlanetCanvas.css 一致） */
export const UI_PLANET_IN_FRAME_RATIO = 0.88
export const UI_FRAME_BASE_PX = 200
export const UI_STICKER_BASE_PX = 28

export interface ShareStickerLayout {
  cx: number
  cy: number
  planetSize: number
  frameSize: number
  frameLeft: number
  frameTop: number
}

export function getShareStickerLayout(
  size: number,
  planetSizeRatio = 0.52,
  centerX = size * 0.5,
  centerY = size * 0.5,
): ShareStickerLayout {
  const planetSize = size * planetSizeRatio
  const frameSize = planetSize / UI_PLANET_IN_FRAME_RATIO
  return {
    cx: centerX,
    cy: centerY,
    planetSize,
    frameSize,
    frameLeft: centerX - frameSize / 2,
    frameTop: centerY - frameSize / 2,
  }
}

export function mapStickerToShareCanvas(
  sticker: PlacedSticker,
  layout: ShareStickerLayout,
): { x: number; y: number; fontSize: number } {
  const fontSize = (UI_STICKER_BASE_PX / UI_FRAME_BASE_PX) * layout.frameSize * sticker.scale
  return {
    x: layout.frameLeft + (sticker.x / 100) * layout.frameSize,
    y: layout.frameTop + (sticker.y / 100) * layout.frameSize,
    fontSize,
  }
}

export function drawStickersOnCanvas(
  ctx: CanvasRenderingContext2D,
  stickers: PlacedSticker[],
  layout: ShareStickerLayout,
): void {
  if (stickers.length === 0) return

  for (const sticker of stickers) {
    const { x, y, fontSize } = mapStickerToShareCanvas(sticker, layout)
    ctx.save()
    ctx.font = `${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(0,0,0,0.55)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 3
    ctx.fillText(sticker.emoji, x, y)
    ctx.restore()
  }
}
