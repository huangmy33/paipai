import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DayRecord } from '../types'
import type { PlanetTravelWeeklyReport } from '../types/weeklyReport'
import { getWeekRangeDisplay } from '../utils/date'
import {
  generateWeeklyReport,
  summarizeWeekForDisplay,
} from '../utils/generateWeeklyReport'
import { getRecordsInWeek } from '../utils/records'
import { isJournalSaved } from '../utils/journal'
import './WeeklyReportModal.css'

interface WeeklyReportModalProps {
  open: boolean
  onClose: () => void
  records: Record<string, DayRecord>
  demoRecords?: Record<string, DayRecord>
  weekAnchor: Date
}

export function WeeklyReportModal({
  open,
  onClose,
  records,
  demoRecords,
  weekAnchor,
}: WeeklyReportModalProps) {
  const [report, setReport] = useState<PlanetTravelWeeklyReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const weekRecords = useMemo(
    () =>
      getRecordsInWeek(
        records,
        weekAnchor,
        demoRecords,
        (r) => !!(r.planetUrl && r.outlook),
      ),
    [records, weekAnchor, demoRecords],
  )

  const weekSummary = useMemo(
    () => summarizeWeekForDisplay(weekAnchor, weekRecords.length),
    [weekAnchor, weekRecords.length],
  )

  useEffect(() => {
    if (!open) return
    setReport(null)
    setError(null)
  }, [open, weekAnchor])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const handleGenerate = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await generateWeeklyReport(weekRecords, weekAnchor)
      setReport(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : '周报生成失败，请重试')
    } finally {
      setLoading(false)
    }
  }, [weekRecords, weekAnchor])

  if (!open) return null

  return (
    <div className="weekly-modal__backdrop" onClick={onClose}>
      <div
        className="weekly-modal"
        role="dialog"
        aria-labelledby="weekly-modal-title"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="weekly-modal__header">
          <div>
            <h2 id="weekly-modal-title" className="weekly-modal__title">
              星球旅行周报
            </h2>
            <p className="weekly-modal__range">{getWeekRangeDisplay(weekAnchor)}</p>
            <p className="weekly-modal__summary">{weekSummary}</p>
          </div>
          <button type="button" className="weekly-modal__close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>

        {!report && (
          <div className="weekly-modal__intro">
            {weekRecords.length === 0 ? (
              <p className="weekly-modal__empty">
                本周还没有可汇总的心情记录。先拍一张自拍，或切换到有更多记录的周再来。
              </p>
            ) : (
              <ul className="weekly-modal__stats">
                {weekRecords.slice(0, 5).map((record) => (
                  <li key={record.id}>
                    <span>{record.outlook?.mood}</span>
                    <span>指数 {record.outlook?.moodIndex}</span>
                    {isJournalSaved(record) && <em>含日记</em>}
                  </li>
                ))}
                {weekRecords.length > 5 && (
                  <li className="weekly-modal__stats-more">…还有 {weekRecords.length - 5} 条</li>
                )}
              </ul>
            )}
            <button
              type="button"
              className="weekly-modal__generate"
              disabled={loading || weekRecords.length === 0}
              onClick={() => void handleGenerate()}
            >
              {loading ? '星旅人撰写中…' : '生成本周周报'}
            </button>
          </div>
        )}

        {error && (
          <p className="weekly-modal__error" role="alert">
            {error}
          </p>
        )}

        {report && (
          <div className="weekly-modal__body">
            <section className="weekly-report__opening">
              <h3>{report.opening.title}</h3>
              <p className="weekly-report__hook">{report.opening.one_line_hook}</p>
              <p className="weekly-report__setting">{report.opening.setting_line}</p>
            </section>

            {report.itinerary.planets.map((planet) => (
              <article key={planet.planet_id} className="weekly-report__planet">
                <header className="weekly-report__planet-head">
                  <span className="weekly-report__planet-id">{planet.planet_id}</span>
                  <h4>{planet.planet_name}</h4>
                </header>
                <p className="weekly-report__arrival">{planet.arrival_line}</p>
                <p className="weekly-report__weather">{planet.weather_metaphor}</p>
                <p className="weekly-report__object">物件：{planet.signature_object}</p>

                <div className="weekly-report__encounter">
                  <p>{planet.encounter.who_or_what}</p>
                  {planet.encounter.mini_dialogue.map((line, i) => (
                    <p key={i} className="weekly-report__dialogue">
                      <strong>{line.speaker}</strong>：{line.line}
                    </p>
                  ))}
                </div>

                <div className="weekly-report__healing">
                  <p>{planet.healing_action.action}</p>
                  <p className="weekly-report__meaning">{planet.healing_action.meaning}</p>
                </div>

                <p className="weekly-report__takeaway">{planet.takeaway_line}</p>
                <p className="weekly-report__voiceover">{planet.voiceover_paragraph}</p>
              </article>
            ))}

            <section className="weekly-report__closing">
              <p>{report.closing.map_summary}</p>
              <p className="weekly-report__gift">{report.closing.gift_line}</p>
              <p className="weekly-report__teaser">{report.closing.next_week_teaser}</p>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
