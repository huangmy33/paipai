function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('星球图片加载失败'))
    img.src = src
  })
}

function colorDistance(
  r: number,
  g: number,
  b: number,
  tr: number,
  tg: number,
  tb: number,
): number {
  return Math.sqrt((r - tr) ** 2 + (g - tg) ** 2 + (b - tb) ** 2)
}

function sampleCornerColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): [number, number, number] {
  const samples: [number, number, number][] = []
  const points = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
  ]
  for (const [x, y] of points) {
    const i = (y * width + x) * 4
    samples.push([data[i], data[i + 1], data[i + 2]])
  }
  const avg: [number, number, number] = [0, 0, 0]
  for (const s of samples) {
    avg[0] += s[0]
    avg[1] += s[1]
    avg[2] += s[2]
  }
  return [avg[0] / 4, avg[1] / 4, avg[2] / 4]
}

/**
 * 将纯色背景抠为透明 PNG，返回 blob URL。
 * 优先移除洋红抠图色，并辅以四角采样背景色。
 */
export async function removeSolidBackground(imageUrl: string): Promise<string> {
  const img = await loadImage(imageUrl)
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('无法处理星球图片')

  ctx.drawImage(img, 0, 0)
  const { width, height } = canvas
  const imageData = ctx.getImageData(0, 0, width, height)
  const data = imageData.data

  const cornerBg = sampleCornerColor(data, width, height)
  const chroma: [number, number, number] = [255, 0, 255]
  const hardTolerance = 72
  const softTolerance = 110

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const dChroma = colorDistance(r, g, b, chroma[0], chroma[1], chroma[2])
    const dCorner = colorDistance(r, g, b, cornerBg[0], cornerBg[1], cornerBg[2])
    const d = Math.min(dChroma, dCorner)

    if (d <= hardTolerance) {
      data[i + 3] = 0
    } else if (d <= softTolerance) {
      const t = (d - hardTolerance) / (softTolerance - hardTolerance)
      data[i + 3] = Math.round(255 * t)
    }
  }

  ctx.putImageData(imageData, 0, 0)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('透明底转换失败'))),
      'image/png',
    )
  })

  return URL.createObjectURL(blob)
}

/**
 * 用参考星球图的透明通道裁剪生成图，保证完整圆形贴纸构图。
 */
export async function applyReferenceAlphaMask(
  generatedUrl: string,
  referenceDataUrl: string,
): Promise<string> {
  const [genImg, refImg] = await Promise.all([
    loadImage(generatedUrl),
    loadImage(referenceDataUrl),
  ])

  const width = genImg.naturalWidth
  const height = genImg.naturalHeight
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('无法处理星球图片')

  ctx.drawImage(genImg, 0, 0, width, height)
  const genData = ctx.getImageData(0, 0, width, height)

  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(refImg, 0, 0, width, height)
  const refData = ctx.getImageData(0, 0, width, height)

  for (let i = 0; i < genData.data.length; i += 4) {
    const refAlpha = refData.data[i + 3]
    if (refAlpha < 12) {
      genData.data[i + 3] = 0
    } else {
      genData.data[i + 3] = Math.min(genData.data[i + 3], refAlpha)
    }
  }

  ctx.putImageData(genData, 0, 0)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('参考蒙版处理失败'))),
      'image/png',
    )
  })

  return URL.createObjectURL(blob)
}
