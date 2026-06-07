import type { MentalOutlook } from '../types'
import { analyzeFace } from './faceAnalysis'
import { generatePlanetImage } from './generatePlanetImage'
import { pickPlanetByMoodIndex } from './moodToPlanet'
import type { Planet } from '../data/planets'
import { moodIndexToLevel } from '../data/planets'

const MOOD_PALETTES: Record<string, MentalOutlook['colors']> = {
  明亮: {
    primary: '#ffd166',
    secondary: '#ef476f',
    glow: 'rgba(255, 209, 102, 0.55)',
    ring: 'rgba(239, 71, 111, 0.35)',
  },
  平静: {
    primary: '#7eb8da',
    secondary: '#a8dadc',
    glow: 'rgba(126, 184, 218, 0.5)',
    ring: 'rgba(168, 218, 220, 0.4)',
  },
  深邃: {
    primary: '#5c4d7d',
    secondary: '#9d84b7',
    glow: 'rgba(92, 77, 125, 0.55)',
    ring: 'rgba(157, 132, 183, 0.35)',
  },
  温暖: {
    primary: '#f4a261',
    secondary: '#e76f51',
    glow: 'rgba(244, 162, 97, 0.5)',
    ring: 'rgba(231, 111, 81, 0.35)',
  },
  清新: {
    primary: '#52b788',
    secondary: '#95d5b2',
    glow: 'rgba(82, 183, 136, 0.45)',
    ring: 'rgba(149, 213, 178, 0.35)',
  },
  低落: {
    primary: '#4a5568',
    secondary: '#718096',
    glow: 'rgba(74, 85, 104, 0.45)',
    ring: 'rgba(113, 128, 150, 0.35)',
  },
  未知: {
    primary: '#6b7280',
    secondary: '#9ca3af',
    glow: 'rgba(107, 114, 128, 0.3)',
    ring: 'rgba(156, 163, 175, 0.25)',
  },
}

const DEFAULT_TAGS: Record<string, string[]> = {
  明亮: ['积极', '开朗', '活力'],
  平静: ['平和', '专注', '内省'],
  深邃: ['沉思', '敏感', '细腻'],
  温暖: ['亲和', '柔软', '感恩'],
  清新: ['轻盈', '自然', '舒展'],
  低落: ['疲惫', '安静', '需要休息'],
  未知: ['待探索'],
}

function moodFromIndex(moodIndex: number): string {
  if (moodIndex >= 80) return '明亮'
  if (moodIndex >= 65) return '清新'
  if (moodIndex >= 50) return '温暖'
  if (moodIndex >= 35) return '平静'
  if (moodIndex >= 20) return '深邃'
  return '低落'
}

function resolvePalette(mood: string, moodIndex: number): MentalOutlook['colors'] {
  if (MOOD_PALETTES[mood]) return MOOD_PALETTES[mood]
  return MOOD_PALETTES[moodFromIndex(moodIndex)]
}

function resolveTags(mood: string, tags: string[]): string[] {
  if (tags.length > 0) return tags
  return DEFAULT_TAGS[mood] ?? DEFAULT_TAGS[moodFromIndex(50)]
}

export function buildOutlook(
  moodIndex: number,
  mood: string,
  tags: string[],
): MentalOutlook {
  const normalizedMood = MOOD_PALETTES[mood] ? mood : moodFromIndex(moodIndex)
  return {
    mood: normalizedMood,
    moodIndex,
    energy: moodIndex,
    colors: resolvePalette(mood, moodIndex),
    tags: resolveTags(normalizedMood, tags),
  }
}

export interface AnalysisResult {
  outlook: MentalOutlook
  planet: Planet
}

export async function analyzeSelfie(file: File): Promise<AnalysisResult> {
  const face = await analyzeFace(file)
  const outlook = buildOutlook(face.moodIndex, face.mood, face.tags)
  const level = moodIndexToLevel(face.moodIndex)

  let planet: Planet
  try {
    const url = await generatePlanetImage({
      abstractTraits: face.abstractTraits,
      planetArchetype: face.planetArchetype,
      outlook,
      level,
    })
    planet = { id: `ai-planet-${level}`, level, url }
  } catch (err) {
    console.warn('AI 星球生成失败，使用预设星球', err)
    planet = pickPlanetByMoodIndex(face.moodIndex)
  }

  return { outlook, planet }
}
