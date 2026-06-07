import type { DayRecord, MentalOutlook } from '../types'
import { getPlanetByLevel, moodIndexToLevel } from './planets'
import { formatDateKey } from '../utils/date'
import { formatRecordTimestamp } from '../utils/records'

const MOOD_COLORS: Record<string, MentalOutlook['colors']> = {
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
}

const MOOD_TAGS: Record<string, string[]> = {
  明亮: ['积极', '开朗', '活力'],
  平静: ['平和', '专注', '内省'],
  深邃: ['沉思', '敏感', '细腻'],
  温暖: ['亲和', '柔软', '感恩'],
  清新: ['轻盈', '自然', '舒展'],
}

function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return formatDateKey(d)
}

function outlook(mood: string, moodIndex: number): MentalOutlook {
  return {
    mood,
    moodIndex,
    energy: moodIndex,
    colors: MOOD_COLORS[mood],
    tags: MOOD_TAGS[mood],
  }
}

function demoEntry(
  days: number,
  mood: string,
  moodIndex: number,
  moodNote: string,
  hour = 12,
  minute = 0,
  second = 0,
): [string, DayRecord] {
  const p = getPlanetByLevel(moodIndexToLevel(moodIndex))
  const date = daysAgo(days)
  const createdAt = formatRecordTimestamp(
    new Date(
      Number(date.slice(0, 4)),
      Number(date.slice(5, 7)) - 1,
      Number(date.slice(8, 10)),
      hour,
      minute,
      second,
    ),
  )
  const id = `demo-${createdAt}`
  return [
    id,
    {
      id,
      createdAt,
      date,
      outlook: outlook(mood, moodIndex),
      stickers: [],
      selfieUrl: null,
      planetUrl: p.url,
      moodNote,
      cloudMask: null,
      cloudClearPercent: 0,
      rainMode: 'gray',
      starlightLevel: 0,
      cloudIntroSeen: false,
      aiFeedback: null,
      journalPhotos: [],
    },
  ]
}

/** 左侧历程预览用示例数据（按记录 id 索引，同一天可有多条） */
export const DEMO_HISTORY: Record<string, DayRecord> = Object.fromEntries([
  demoEntry(0, '明亮', 78, '今天阳光很好，心情也跟着亮起来了。', 9, 15, 20),
  demoEntry(0, '清新', 72, '傍晚散步，又记录了一次心情。', 18, 42, 5),
  demoEntry(1, '平静', 62, '在家读了一下午书，内心很安宁。', 14, 30, 0),
  demoEntry(3, '温暖', 71, '和朋友吃了火锅，聊了很多开心的事。', 19, 5, 18),
  demoEntry(5, '深邃', 45, '有点累，但想清楚了接下来要做的事。', 22, 10, 33),
  demoEntry(8, '清新', 83, '去公园散步，风吹过的时候特别治愈。', 11, 20, 0),
  demoEntry(12, '明亮', 90, '派对玩疯了，是近期最快乐的一天！', 21, 55, 40),
])

export const USE_DEMO_HISTORY = false
