import { useMemo } from 'react'
import type { DayRecord } from '../types'
import { formatHistoryDate, formatHistoryTime } from '../utils/date'
import { isJournalSaved } from '../utils/journal'
import { getRecordsForDay } from '../utils/records'
import './MoodHistoryPanel.css'

interface MoodHistoryPanelProps {
  records: Record<string, DayRecord>
  selectedDateKey: string
  selectedRecordId: string | null
  onSelectRecord: (record: DayRecord) => void
  demoRecords?: Record<string, DayRecord>
}

function isHistoryEntry(record: DayRecord): boolean {
  return !!(isJournalSaved(record) || record.outlook || record.planetUrl)
}

function getSummary(record: DayRecord): string {
  if (record.moodNote) {
    const suffix = record.journalPhotos.length > 0 ? ' 📷' : ''
    return `${record.moodNote}${suffix}`
  }
  if (record.journalPhotos.length > 0) return `📷 图片日记 · ${record.journalPhotos.length} 张`
  if (record.outlook)
    return `${record.outlook.mood} · 心情指数 ${record.outlook.moodIndex}`
  return '心情星球'
}

export function MoodHistoryPanel({
  records,
  selectedDateKey,
  selectedRecordId,
  onSelectRecord,
  demoRecords,
}: MoodHistoryPanelProps) {
  const historyItems = useMemo(() => {
    return getRecordsForDay(records, selectedDateKey, demoRecords)
      .filter(isHistoryEntry)
      .filter((r) => r.planetUrl)
  }, [records, selectedDateKey, demoRecords])

  const dateLabel = formatHistoryDate(selectedDateKey)

  return (
    <aside className="mood-history">
      <header className="mood-history__header">
        <h2 className="mood-history__title">心情历程</h2>
        <span className="mood-history__count">
          {dateLabel} · {historyItems.length} 条
          {demoRecords && Object.keys(records).length === 0 && (
            <em className="mood-history__demo-tag">示例</em>
          )}
        </span>
      </header>

      <div className="mood-history__list">
        {historyItems.length === 0 ? (
          <p className="mood-history__empty">
            {dateLabel}还没有记录
            <br />
            切换其他日期浏览，或回到今天拍照记录
          </p>
        ) : (
          historyItems.map((record) => {
            const isSelected = record.id === selectedRecordId
            return (
              <button
                key={record.id}
                type="button"
                className={`mood-history__item ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectRecord(record)}
              >
                <div className="mood-history__planet">
                  <img src={record.planetUrl!} alt="" />
                </div>
                <div className="mood-history__info">
                  <div className="mood-history__meta">
                    <span className="mood-history__date">
                      {formatHistoryTime(record.createdAt) || dateLabel}
                    </span>
                  </div>
                  <p className="mood-history__summary">{getSummary(record)}</p>
                  {record.outlook && (
                    <span className="mood-history__mood">{record.outlook.mood}</span>
                  )}
                </div>
              </button>
            )
          })
        )}
      </div>
    </aside>
  )
}
