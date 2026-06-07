import { getPlanetByLevel } from '../data/planets'

const referenceCache = new Map<number, string>()

/** 按情绪层级加载预设星球参考图（data URL） */
export async function loadPlanetReferenceDataUrl(level: number): Promise<string> {
  const safe = Math.min(10, Math.max(1, Math.round(level)))
  const cached = referenceCache.get(safe)
  if (cached) return cached

  const { url } = getPlanetByLevel(safe)
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`无法加载参考星球图：${url}`)
  }

  const blob = await res.blob()
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('参考星球图读取失败'))
    reader.readAsDataURL(blob)
  })

  referenceCache.set(safe, dataUrl)
  return dataUrl
}
