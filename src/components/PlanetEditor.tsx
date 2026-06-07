import { useState, useCallback, useMemo, useEffect } from 'react'
import type { DayRecord } from '../types'
import { analyzeSelfie } from '../utils/analyzeOutlook'
import { formatDateKey, formatRecordLabel, isTodayKey, parseDateKey } from '../utils/date'
import {
  createEmptyRecord,
  createRecordId,
  formatRecordTimestamp,
  getLatestRecordForDay,
  getRecordCountsByDay,
  getRecordedDates,
  mergeRecordMaps,
} from '../utils/records'
import { DEMO_HISTORY, USE_DEMO_HISTORY } from '../data/demoHistory'
import { PlanetCanvas } from './PlanetCanvas'
import { PhotoActions } from './PhotoActions'
import { CalendarBar } from './CalendarBar'
import { StickerPanel } from './StickerPanel'
import { MoodJournalModal } from './MoodJournalModal'
import { MoodFeedbackCard } from './MoodFeedbackCard'
import { MoodHistoryPanel } from './MoodHistoryPanel'
import { WeeklyReportModal } from './WeeklyReportModal'
import { analyzeMoodJournal } from '../utils/analyzeMoodJournal'
import { isJournalSaved, MAX_JOURNAL_PHOTOS } from '../utils/journal'
import './PlanetEditor.css'

function createStickerUid() {
  return `sticker-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function PlanetEditor() {
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [records, setRecords] = useState<Record<string, DayRecord>>({})
  const [analyzing, setAnalyzing] = useState(false)
  const [moodModalOpen, setMoodModalOpen] = useState(false)
  const [draftMoodNote, setDraftMoodNote] = useState('')
  const [draftJournalPhotos, setDraftJournalPhotos] = useState<string[]>([])
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [feedbackAnalyzing, setFeedbackAnalyzing] = useState(false)
  const [feedbackDismissed, setFeedbackDismissed] = useState(false)
  const [weeklyOpen, setWeeklyOpen] = useState(false)

  const demoRecords = USE_DEMO_HISTORY ? DEMO_HISTORY : undefined

  const dateKey = formatDateKey(selectedDate)
  const canRecordToday = isTodayKey(dateKey)
  const mergedRecords = useMemo(
    () => mergeRecordMaps(records, demoRecords),
    [records, demoRecords],
  )

  const currentRecord = useMemo(() => {
    if (selectedRecordId && mergedRecords[selectedRecordId]) {
      return mergedRecords[selectedRecordId]
    }
    return createEmptyRecord(dateKey)
  }, [selectedRecordId, mergedRecords, dateKey])

  const dateLabel = currentRecord.createdAt
    ? formatRecordLabel(currentRecord.date, currentRecord.createdAt)
    : `${selectedDate.getFullYear()}年${selectedDate.getMonth() + 1}月${selectedDate.getDate()}日`

  useEffect(() => {
    setMoodModalOpen(false)
    setAnalysisError(null)
    setFeedbackDismissed(false)
  }, [selectedRecordId])

  const isHistoryRecord = useCallback(
    (record: DayRecord) => !!(record.outlook || isJournalSaved(record) || record.planetUrl),
    [],
  )

  const recordedDates = useMemo(
    () => getRecordedDates(records, demoRecords, isHistoryRecord),
    [records, demoRecords, isHistoryRecord],
  )

  const recordCountsByDay = useMemo(
    () => getRecordCountsByDay(records, demoRecords, isHistoryRecord),
    [records, demoRecords, isHistoryRecord],
  )

  const handleDateSelect = useCallback(
    (date: Date) => {
      setSelectedDate(date)
      const key = formatDateKey(date)
      const latest = getLatestRecordForDay(records, key, demoRecords)
      setSelectedRecordId(latest?.id ?? null)
    },
    [records, demoRecords],
  )

  const goToToday = useCallback(() => {
    handleDateSelect(new Date())
  }, [handleDateSelect])

  const handleSelectRecord = useCallback((record: DayRecord) => {
    setSelectedRecordId(record.id)
    setSelectedDate(parseDateKey(record.date))
  }, [])

  const updateRecord = useCallback(
    (patch: Partial<DayRecord> | ((prev: DayRecord) => Partial<DayRecord>)) => {
      if (!selectedRecordId) return
      setRecords((prev) => {
        const merged = mergeRecordMaps(prev, demoRecords)
        const existing = merged[selectedRecordId]
        if (!existing || !isTodayKey(existing.date)) return prev
        const updates = typeof patch === 'function' ? patch(existing) : patch
        return {
          ...prev,
          [selectedRecordId]: { ...existing, ...updates },
        }
      })
    },
    [selectedRecordId, demoRecords],
  )

  const handlePhotoSelected = async (file: File) => {
    if (!canRecordToday) return

    const url = URL.createObjectURL(file)
    const now = new Date()
    const id = createRecordId()
    const recordDate = formatDateKey(now)
    const createdAt = formatRecordTimestamp(now)
    setAnalysisError(null)

    const baseRecord: DayRecord = {
      id,
      createdAt,
      date: recordDate,
      outlook: null,
      stickers: [],
      selfieUrl: url,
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

    setRecords((prev) => ({ ...prev, [id]: baseRecord }))
    setSelectedRecordId(id)
    setSelectedDate(parseDateKey(recordDate))
    setAnalyzing(true)

    try {
      const { outlook, planet } = await analyzeSelfie(file)
      setRecords((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          outlook,
          selfieUrl: url,
          planetUrl: planet.url,
          cloudMask: null,
          cloudClearPercent: 0,
          rainMode: 'gray',
          starlightLevel: 0,
          cloudIntroSeen: false,
          aiFeedback: null,
          journalPhotos: [],
        },
      }))
    } catch (err) {
      setRecords((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          selfieUrl: url,
          outlook: null,
          planetUrl: null,
          cloudMask: null,
          cloudClearPercent: 0,
          rainMode: 'gray',
          starlightLevel: 0,
          cloudIntroSeen: false,
          aiFeedback: null,
          journalPhotos: [],
          moodNote: '',
        },
      }))
      setAnalysisError(err instanceof Error ? err.message : '分析失败，请重试')
    } finally {
      setAnalyzing(false)
    }
  }

  const addSticker = (stickerId: string, emoji: string, x = 50, y = 50) => {
    updateRecord((prev) => ({
      stickers: [
        ...prev.stickers,
        {
          uid: createStickerUid(),
          stickerId,
          emoji,
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          scale: 1,
        },
      ],
    }))
  }

  const moveSticker = (uid: string, x: number, y: number) => {
    updateRecord((prev) => ({
      stickers: prev.stickers.map((s) => (s.uid === uid ? { ...s, x, y } : s)),
    }))
  }

  const removeSticker = (uid: string) => {
    updateRecord((prev) => ({
      stickers: prev.stickers.filter((s) => s.uid !== uid),
    }))
  }

  const openMoodModal = () => {
    if (!canRecordToday) return
    setDraftMoodNote(currentRecord.moodNote)
    setDraftJournalPhotos([...currentRecord.journalPhotos])
    setMoodModalOpen(true)
  }

  const closeMoodModal = () => {
    const saved = new Set(currentRecord.journalPhotos)
    for (const url of draftJournalPhotos) {
      if (!saved.has(url)) URL.revokeObjectURL(url)
    }
    setMoodModalOpen(false)
  }

  const addDraftJournalPhotos = (files: FileList) => {
    const slots = MAX_JOURNAL_PHOTOS - draftJournalPhotos.length
    if (slots <= 0) return
    const picked = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, slots)
    if (picked.length === 0) return
    const urls = picked.map((f) => URL.createObjectURL(f))
    setDraftJournalPhotos((prev) => [...prev, ...urls])
  }

  const removeDraftJournalPhoto = (index: number) => {
    setDraftJournalPhotos((prev) => {
      const next = [...prev]
      const [removed] = next.splice(index, 1)
      const stillSaved = currentRecord.journalPhotos.includes(removed)
      if (removed && !stillSaved) URL.revokeObjectURL(removed)
      return next
    })
  }

  const saveMoodNote = async () => {
    if (!canRecordToday || !currentRecord.planetUrl) return
    const note = draftMoodNote.trim()
    const photos = [...draftJournalPhotos]
    if (!note && photos.length === 0) return
    if (!currentRecord.selfieUrl) {
      setAnalysisError('请先上传自拍，才能进行图文综合分析')
      return
    }

    setMoodModalOpen(false)
    setFeedbackDismissed(false)
    setFeedbackAnalyzing(true)
    setAnalysisError(null)

    for (const url of currentRecord.journalPhotos) {
      if (!photos.includes(url)) URL.revokeObjectURL(url)
    }

    updateRecord({ moodNote: note, journalPhotos: photos })

    try {
      const aiFeedback = await analyzeMoodJournal({
        selfieUrl: currentRecord.selfieUrl,
        moodNote: note,
        journalPhotoUrls: photos,
        outlook: currentRecord.outlook,
      })
      updateRecord({ moodNote: note, journalPhotos: photos, aiFeedback })
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : '综合分析失败，请重试')
    } finally {
      setFeedbackAnalyzing(false)
    }
  }

  const handleCloudMaskChange = useCallback(
    (mask: string | null, clearPercent: number) => {
      updateRecord({ cloudMask: mask, cloudClearPercent: clearPercent })
    },
    [updateRecord],
  )

  const handleCloudIntroComplete = useCallback(() => {
    updateRecord({ cloudIntroSeen: true })
  }, [updateRecord])

  const handleStarlightScatter = useCallback(() => {
    updateRecord((prev) => ({
      starlightLevel: Math.min(24, (prev.starlightLevel ?? 0) + 1),
    }))
  }, [updateRecord])

  const handleMeteorShatter = useCallback(() => {
    updateRecord((prev) => ({
      starlightLevel: Math.min(24, (prev.starlightLevel ?? 0) + 1),
    }))
  }, [updateRecord])

  return (
    <div className="planet-editor">
      <header className="planet-editor__header">
        <h1 className="planet-editor__title">拍拍星球</h1>
        <p className="planet-editor__subtitle">把自拍里的温柔与内省，变成我的专属星球🌍</p>
        <button
          type="button"
          className="planet-editor__weekly-btn"
          onClick={() => setWeeklyOpen(true)}
        >
          星球旅行周报
        </button>
      </header>

      <main className="planet-editor__main">
        <MoodHistoryPanel
          records={records}
          selectedDateKey={dateKey}
          demoRecords={demoRecords}
          selectedRecordId={selectedRecordId}
          onSelectRecord={handleSelectRecord}
        />

        <section className="planet-editor__center">
          <PlanetCanvas
            outlook={currentRecord.outlook}
            planetUrl={currentRecord.planetUrl}
            stickers={currentRecord.stickers}
            analyzing={analyzing}
            cloudMask={currentRecord.cloudMask}
            cloudClearPercent={currentRecord.cloudClearPercent}
            cloudIntroSeen={currentRecord.cloudIntroSeen ?? false}
            moodNote={currentRecord.moodNote}
            journalPhotos={currentRecord.journalPhotos ?? []}
            starlightLevel={currentRecord.starlightLevel ?? 0}
            onCloudMaskChange={handleCloudMaskChange}
            onCloudIntroComplete={handleCloudIntroComplete}
            onStarlightScatter={handleStarlightScatter}
            onMeteorShatter={handleMeteorShatter}
            onStickerMove={moveSticker}
            onStickerRemove={removeSticker}
            onDropSticker={addSticker}
            onPlanetDoubleClick={openMoodModal}
            dateKey={dateKey}
            exportKey={currentRecord.createdAt || undefined}
            createdAt={currentRecord.createdAt || undefined}
            readOnly={!canRecordToday}
          />
          <PhotoActions
            onPhotoSelected={handlePhotoSelected}
            disabled={analyzing || !canRecordToday}
          />
          {canRecordToday ? null : (
            <p className="planet-editor__readonly-notice">
              正在查看历史记录，只能记录今天的心情
              <button type="button" className="planet-editor__today-btn" onClick={goToToday}>
                回到今天
              </button>
            </p>
          )}

          {(feedbackAnalyzing || (currentRecord.aiFeedback && !feedbackDismissed)) && (
            <MoodFeedbackCard
              feedback={currentRecord.aiFeedback}
              loading={feedbackAnalyzing}
              onDismiss={
                currentRecord.aiFeedback
                  ? () => setFeedbackDismissed(true)
                  : undefined
              }
            />
          )}

          {analysisError && (
            <p className="planet-editor__error" role="alert">
              {analysisError}
            </p>
          )}

          {currentRecord.selfieUrl && (
            <div className="planet-editor__preview">
              <img src={currentRecord.selfieUrl} alt="自拍预览" />
              <span>{currentRecord.createdAt ? '本次自拍' : '今日自拍'}</span>
              {currentRecord.outlook && (
                <span className="planet-editor__index">
                  心情指数 {currentRecord.outlook.moodIndex}
                </span>
              )}
            </div>
          )}
        </section>

        <section className="planet-editor__right">
          <CalendarBar
            selectedDate={selectedDate}
            onDateSelect={handleDateSelect}
            recordedDates={recordedDates}
            recordCounts={recordCountsByDay}
          />
          <StickerPanel
            onStickerTap={(id, emoji) => addSticker(id, emoji)}
            disabled={!canRecordToday}
            highlightStickerId={
              currentRecord.outlook &&
              currentRecord.outlook.moodIndex < 60 &&
              currentRecord.cloudClearPercent < 85
                ? 'broom'
                : undefined
            }
          />
        </section>
      </main>

      <MoodJournalModal
        open={moodModalOpen}
        value={draftMoodNote}
        photos={draftJournalPhotos}
        dateLabel={dateLabel}
        onChange={setDraftMoodNote}
        onAddPhotos={addDraftJournalPhotos}
        onRemovePhoto={removeDraftJournalPhoto}
        onSave={saveMoodNote}
        onClose={closeMoodModal}
        saving={feedbackAnalyzing}
      />

      <WeeklyReportModal
        open={weeklyOpen}
        onClose={() => setWeeklyOpen(false)}
        records={records}
        demoRecords={demoRecords}
        weekAnchor={selectedDate}
      />
    </div>
  )
}
