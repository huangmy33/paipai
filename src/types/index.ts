export interface MentalOutlook {
  mood: string
  /** 心情指数 0-100 */
  moodIndex: number
  energy: number
  colors: {
    primary: string
    secondary: string
    glow: string
    ring: string
  }
  tags: string[]
}

export interface Sticker {
  id: string
  emoji: string
  label: string
  category: string
}

export interface PlacedSticker {
  uid: string
  stickerId: string
  emoji: string
  x: number
  y: number
  scale: number
}

export interface DayRecord {
  /** 唯一记录 id */
  id: string
  /** 创建时间，精确到秒：YYYY-MM-DDTHH:mm:ss */
  createdAt: string
  /** 所属日期 YYYY-MM-DD，用于日历分组 */
  date: string
  outlook: MentalOutlook | null
  stickers: PlacedSticker[]
  selfieUrl: string | null
  planetUrl: string | null
  moodNote: string
  /** 日记配图（blob URL） */
  journalPhotos: string[]
  /** 乌云擦除进度画布（data URL） */
  cloudMask: string | null
  cloudClearPercent: number
  /** 情绪雨模式：低落默认 gray，转化后为 starlight */
  rainMode: 'gray' | 'starlight'
  /** 撒星光积攒等级，影响光晕与自转 */
  starlightLevel: number
  /** 是否已播放乌云开场叙事 */
  cloudIntroSeen: boolean
  /** 图文综合 AI 反馈 */
  aiFeedback: MoodAiFeedback | null
}

export interface MoodAiFeedback {
  title: string
  summary: string
  insight: string
  suggestion: string
  encouragement: string
  tags: string[]
}
