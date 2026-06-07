import { formatDateKey, getWeekDays, WEEK_LABELS } from '../utils/date'
import './CalendarBar.css'

interface CalendarBarProps {
  selectedDate: Date
  onDateSelect: (date: Date) => void
  recordedDates: Set<string>
  recordCounts?: Map<string, number>
}

export function CalendarBar({
  selectedDate,
  onDateSelect,
  recordedDates,
  recordCounts,
}: CalendarBarProps) {
  const weekDays = getWeekDays(selectedDate)
  const selectedKey = formatDateKey(selectedDate)
  const monthLabel = `${selectedDate.getFullYear()}年${selectedDate.getMonth() + 1}月`

  const shiftWeek = (delta: number) => {
    const next = new Date(selectedDate)
    next.setDate(selectedDate.getDate() + delta * 7)
    onDateSelect(next)
  }

  return (
    <div className="calendar-bar">
      <div className="calendar-bar__header">
        <button type="button" className="calendar-bar__nav" onClick={() => shiftWeek(-1)} aria-label="上一周">
          ‹
        </button>
        <div className="calendar-bar__title">
          <span className="calendar-bar__label">日历</span>
          <span className="calendar-bar__month">{monthLabel}</span>
        </div>
        <button type="button" className="calendar-bar__nav" onClick={() => shiftWeek(1)} aria-label="下一周">
          ›
        </button>
      </div>

      <p className="calendar-bar__hint">选择日期查看心情历程 · 仅今天可新建记录</p>

      <div className="calendar-bar__week">
        {weekDays.map((day, i) => {
          const key = formatDateKey(day)
          const isSelected = key === selectedKey
          const hasRecord = recordedDates.has(key)
          const recordCount = recordCounts?.get(key) ?? 0
          const isToday = key === formatDateKey(new Date())

          return (
            <button
              key={key}
              type="button"
              className={[
                'calendar-bar__day',
                isSelected && 'selected',
                hasRecord && 'has-record',
                isToday && 'today',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onDateSelect(day)}
            >
              <span className="calendar-bar__weekday">周{WEEK_LABELS[i]}</span>
              <span className="calendar-bar__date">{day.getDate()}</span>
              {hasRecord && <span className="calendar-bar__dot" />}
              {recordCount > 1 && (
                <span className="calendar-bar__count">{recordCount}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
