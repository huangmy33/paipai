import type { MentalOutlook } from '../types'
import { getMoodTierVisual } from '../data/moodTier'
import { loadPlanetReferenceDataUrl } from './planetReference'
import { applyReferenceAlphaMask, removeSolidBackground } from './removeImageBackground'

interface GeneratePlanetInput {
  abstractTraits: string
  planetArchetype: string
  outlook: MentalOutlook
  level: number
}

function buildPlanetPrompt(input: GeneratePlanetInput): string {
  const { abstractTraits, planetArchetype, outlook, level } = input
  const tierVisual = getMoodTierVisual(level)
  const { primary, secondary } = outlook.colors

  return [
    '以输入参考图为唯一构图模板，严格保持：一颗完整正圆形星球贴纸居中、完整可见、透明背景、相同大小与位置，',
    '不得裁剪、不得局部特写、不得方形风景、不得改变画幅比例。',
    '在保持星球轮廓与构图完全不变的前提下，仅重绘星球表面纹理、大气与光色。',
    '无生命天体，由冰层、岩石、云层、极光、星尘等地貌构成，禁止任何人形或人脸。',
    `抽象气质：${abstractTraits}。`,
    `星球意象：${planetArchetype}。`,
    `心情「${outlook.mood}」，情绪层级 ${level}/10：${tierVisual}。`,
    `配色倾向主色 ${primary}、辅色 ${secondary}，`,
    '扁平插画游戏贴纸资产风格，柔和光晕，无文字，无多颗星球。',
  ].join('')
}

const NEGATIVE_PROMPT = [
  '局部特写',
  '裁剪',
  '放大细节',
  '方形构图',
  '风景照片',
  '横图',
  '竖图',
  '人脸',
  '人物',
  '人形',
  '肖像',
  '身体',
  '五官',
  '文字',
  '水印',
  '多颗星球',
  '复杂背景',
  '城市',
  '建筑',
  '画框',
  '边框',
].join(', ')

export async function generatePlanetImage(input: GeneratePlanetInput): Promise<string> {
  const apiKey = import.meta.env.VITE_SILICONFLOW_API_KEY
  const apiBase = import.meta.env.VITE_SILICONFLOW_API_BASE ?? 'https://api.siliconflow.cn/v1'
  const model =
    import.meta.env.VITE_SILICONFLOW_IMAGE_MODEL ?? 'Kwai-Kolors/Kolors'

  if (!apiKey) {
    throw new Error('未配置识别 API Key')
  }

  const referenceDataUrl = await loadPlanetReferenceDataUrl(input.level)

  const response = await fetch(`${apiBase}/images/generations`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      prompt: buildPlanetPrompt(input),
      negative_prompt: NEGATIVE_PROMPT,
      image: referenceDataUrl,
      image_size: '1024x1024',
      batch_size: 1,
      num_inference_steps: 28,
      guidance_scale: 6,
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`星球生成失败 (${response.status}): ${errText}`)
  }

  const data = (await response.json()) as {
    images?: { url?: string }[]
    data?: { url?: string }[]
  }

  const remoteUrl =
    data.images?.[0]?.url ?? data.data?.[0]?.url ?? null

  if (!remoteUrl) {
    throw new Error('星球生成 API 未返回图片')
  }

  const imgRes = await fetch(remoteUrl)
  if (!imgRes.ok) {
    throw new Error('下载生成的星球图片失败')
  }

  const blob = await imgRes.blob()
  const tempUrl = URL.createObjectURL(blob)
  let maskedUrl: string | null = null

  try {
    maskedUrl = await applyReferenceAlphaMask(tempUrl, referenceDataUrl)
    return await removeSolidBackground(maskedUrl)
  } finally {
    URL.revokeObjectURL(tempUrl)
    if (maskedUrl) URL.revokeObjectURL(maskedUrl)
  }
}
