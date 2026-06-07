export function formatDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isTodayKey(dateKey: string): boolean {
  return dateKey === formatDateKey(new Date())
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function parseCreatedAt(createdAt: string): Date {
  if (createdAt.includes('T')) {
    const [datePart, timePart] = createdAt.split('T')
    const [y, m, d] = datePart.split('-').map(Number)
    const [h, min, s] = timePart.split(':').map(Number)
    return new Date(y, m - 1, d, h || 0, min || 0, s || 0)
  }
  return parseDateKey(createdAt)
}

export function formatHistoryTime(createdAt: string): string {
  if (!createdAt.includes('T')) return ''
  return createdAt.split('T')[1]?.slice(0, 8) ?? ''
}

export function formatHistoryDateTime(dateKey: string, createdAt: string): string {
  const dateLabel = formatHistoryDate(dateKey)
  const timeLabel = formatHistoryTime(createdAt)
  return timeLabel ? `${dateLabel} ${timeLabel}` : dateLabel
}

export function formatRecordLabel(dateKey: string, createdAt: string): string {
  const date = parseDateKey(dateKey)
  const timeLabel = formatHistoryTime(createdAt)
  if (createdAt && timeLabel) {
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${timeLabel}`
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatHistoryDate(key: string): string {
  const date = parseDateKey(key)
  const today = formatDateKey(new Date())
  if (key === today) return '今天'

  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (key === formatDateKey(yesterday)) return '昨天'

  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function getWeekDays(date: Date): Date[] {
  const day = date.getDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  const monday = new Date(date)
  monday.setDate(date.getDate() + mondayOffset)

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

export function getWeekRangeLabel(date: Date): string {
  const days = getWeekDays(date)
  return `${formatDateKey(days[0])}~${formatDateKey(days[6])}`
}

export function getWeekRangeDisplay(date: Date): string {
  const days = getWeekDays(date)
  const start = days[0]
  const end = days[6]
  return `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 — ${end.getMonth() + 1}月${end.getDate()}日`
}

export function isDateInWeek(dateKey: string, anchor: Date): boolean {
  const keys = new Set(getWeekDays(anchor).map(formatDateKey))
  return keys.has(dateKey)
}

export const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日']
