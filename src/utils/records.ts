import type { DayRecord } from '../types'
import { formatDateKey, getWeekDays } from './date'

export function createRecordId(): string {
  return `rec-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function formatRecordTimestamp(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const h = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  const s = String(date.getSeconds()).padStart(2, '0')
  return `${y}-${m}-${d}T${h}:${min}:${s}`
}

export function createEmptyRecord(dateKey: string): DayRecord {
  return {
    id: '',
    createdAt: '',
    date: dateKey,
    outlook: null,
    stickers: [],
    selfieUrl: null,
    planetUrl: null,
    moodNote: '',
    journalPhotos: [],
    cloudMask: null,
    cloudClearPercent: 0,
    rainMode: 'gray',
    starlightLevel: 0,
    cloudIntroSeen: false,
    aiFeedback: null,
  }
}

export function mergeRecordMaps(
  userRecords: Record<string, DayRecord>,
  demoRecords?: Record<string, DayRecord>,
): Record<string, DayRecord> {
  return { ...(demoRecords ?? {}), ...userRecords }
}

export function listRecords(
  userRecords: Record<string, DayRecord>,
  demoRecords?: Record<string, DayRecord>,
): DayRecord[] {
  return Object.values(mergeRecordMaps(userRecords, demoRecords))
}

export function sortRecordsByTime(records: DayRecord[]): DayRecord[] {
  return [...records].sort((a, b) => {
    const ta = a.createdAt || `${a.date}T00:00:00`
    const tb = b.createdAt || `${b.date}T00:00:00`
    return tb.localeCompare(ta)
  })
}

export function getRecordedDates(
  userRecords: Record<string, DayRecord>,
  demoRecords?: Record<string, DayRecord>,
  predicate?: (record: DayRecord) => boolean,
): Set<string> {
  const dates = new Set<string>()
  for (const record of listRecords(userRecords, demoRecords)) {
    if (!predicate || predicate(record)) dates.add(record.date)
  }
  return dates
}

export function getRecordCountsByDay(
  userRecords: Record<string, DayRecord>,
  demoRecords?: Record<string, DayRecord>,
  predicate?: (record: DayRecord) => boolean,
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const record of listRecords(userRecords, demoRecords)) {
    if (predicate && !predicate(record)) continue
    counts.set(record.date, (counts.get(record.date) ?? 0) + 1)
  }
  return counts
}

export function getRecordsForDay(
  userRecords: Record<string, DayRecord>,
  dateKey: string,
  demoRecords?: Record<string, DayRecord>,
  predicate?: (record: DayRecord) => boolean,
): DayRecord[] {
  return sortRecordsByTime(
    listRecords(userRecords, demoRecords).filter(
      (r) => r.date === dateKey && (!predicate || predicate(r)),
    ),
  )
}

export function getLatestRecordForDay(
  userRecords: Record<string, DayRecord>,
  dateKey: string,
  demoRecords?: Record<string, DayRecord>,
): DayRecord | undefined {
  return getRecordsForDay(userRecords, dateKey, demoRecords)[0]
}

export function getRecordsInWeek(
  userRecords: Record<string, DayRecord>,
  anchorDate: Date,
  demoRecords?: Record<string, DayRecord>,
  predicate?: (record: DayRecord) => boolean,
): DayRecord[] {
  const weekKeys = new Set(getWeekDays(anchorDate).map(formatDateKey))
  return sortRecordsByTime(listRecords(userRecords, demoRecords)).filter(
    (record) => weekKeys.has(record.date) && (!predicate || predicate(record)),
  )
}
