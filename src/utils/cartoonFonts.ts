export interface CartoonWordStyle {
  fontFamily: string
  fontWeight: number
  fill: string
  stroke?: string
  strokeWidth?: number
  rotation: number
  sizeScale: number
}

/** 多种卡通字体风格，词云逐词轮换 */
export const CARTOON_WORD_STYLES: CartoonWordStyle[] = [
  {
    fontFamily: '"ZCOOL KuaiLe"',
    fontWeight: 400,
    fill: '#fff4d6',
    stroke: '#5c4033',
    strokeWidth: 3,
    rotation: -0.1,
    sizeScale: 1.2,
  },
  {
    fontFamily: '"ZCOOL QingKe HuangYou"',
    fontWeight: 400,
    fill: '#ffd6ec',
    stroke: '#c9184a',
    strokeWidth: 3,
    rotation: 0.08,
    sizeScale: 1.1,
  },
  {
    fontFamily: '"Ma Shan Zheng"',
    fontWeight: 400,
    fill: '#b7e4c7',
    stroke: '#2d6a4f',
    strokeWidth: 2.5,
    rotation: -0.06,
    sizeScale: 1.25,
  },
  {
    fontFamily: '"Zhi Mang Xing"',
    fontWeight: 400,
    fill: '#ffe066',
    stroke: '#e07a5f',
    strokeWidth: 3,
    rotation: 0.12,
    sizeScale: 1.15,
  },
  {
    fontFamily: '"ZCOOL KuaiLe"',
    fontWeight: 400,
    fill: '#caf0f8',
    stroke: '#0077b6',
    strokeWidth: 3.5,
    rotation: 0.05,
    sizeScale: 1.05,
  },
  {
    fontFamily: '"ZCOOL QingKe HuangYou"',
    fontWeight: 400,
    fill: '#ffc8dd',
    stroke: '#9d0208',
    strokeWidth: 2.5,
    rotation: -0.14,
    sizeScale: 1.12,
  },
  {
    fontFamily: '"Ma Shan Zheng"',
    fontWeight: 400,
    fill: '#e9c46a',
    stroke: '#6d4c41',
    strokeWidth: 2.5,
    rotation: 0.07,
    sizeScale: 1.22,
  },
  {
    fontFamily: '"Zhi Mang Xing"',
    fontWeight: 400,
    fill: '#d8f3dc',
    stroke: '#40916c',
    strokeWidth: 3,
    rotation: -0.09,
    sizeScale: 1.18,
  },
]

const FONT_FAMILIES = [
  '"ZCOOL KuaiLe"',
  '"ZCOOL QingKe HuangYou"',
  '"Ma Shan Zheng"',
  '"Zhi Mang Xing"',
]

let fontsReady: Promise<void> | null = null

export function ensureCartoonFontsLoaded(): Promise<void> {
  if (fontsReady) return fontsReady

  if (typeof document === 'undefined' || !document.fonts?.load) {
    fontsReady = Promise.resolve()
    return fontsReady
  }

  fontsReady = Promise.all(
    FONT_FAMILIES.map((family) => document.fonts.load(`400 28px ${family}`)),
  )
    .then(() => document.fonts.ready)
    .then(() => undefined)
    .catch(() => undefined)

  return fontsReady
}

export function cartoonFontString(style: CartoonWordStyle, size: number): string {
  const fallback = '"Yuanti SC", "Comic Sans MS", "PingFang SC", sans-serif'
  return `${style.fontWeight} ${size}px ${style.fontFamily}, ${fallback}`
}

export function drawCartoonWord(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  style: CartoonWordStyle,
  baseSize: number,
): void {
  const fontSize = Math.round(baseSize * style.sizeScale)

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(style.rotation)
  ctx.font = cartoonFontString(style, fontSize)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.miterLimit = 2

  if (style.stroke && style.strokeWidth) {
    ctx.lineWidth = style.strokeWidth
    ctx.strokeStyle = style.stroke
    ctx.strokeText(text, 0, 0)
  }

  ctx.fillStyle = style.fill
  ctx.shadowColor = 'rgba(0,0,0,0.4)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 2
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

export function measureCartoonWord(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: CartoonWordStyle,
  baseSize: number,
): { width: number; height: number } {
  const fontSize = Math.round(baseSize * style.sizeScale)
  ctx.font = cartoonFontString(style, fontSize)
  const strokePad = (style.strokeWidth ?? 0) * 2
  const width = ctx.measureText(text).width + strokePad + 12
  return { width, height: fontSize * 1.35 + strokePad + 10 }
}
