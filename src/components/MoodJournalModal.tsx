import { useEffect, useRef } from 'react'
import { MAX_JOURNAL_PHOTOS } from '../utils/journal'
import './MoodJournalModal.css'

interface MoodJournalModalProps {
  open: boolean
  value: string
  photos: string[]
  dateLabel: string
  saving?: boolean
  onChange: (value: string) => void
  onAddPhotos: (files: FileList) => void
  onRemovePhoto: (index: number) => void
  onSave: () => void
  onClose: () => void
}

export function MoodJournalModal({
  open,
  value,
  photos,
  dateLabel,
  saving = false,
  onAddPhotos,
  onRemovePhoto,
  onChange,
  onSave,
  onClose,
}: MoodJournalModalProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canSave = value.trim().length > 0 || photos.length > 0

  useEffect(() => {
    if (open) {
      textareaRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="mood-modal__backdrop" onClick={onClose}>
      <div
        className="mood-modal"
        role="dialog"
        aria-labelledby="mood-modal-title"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mood-modal__header">
          <h2 id="mood-modal-title" className="mood-modal__title">
            今日日记
          </h2>
          <span className="mood-modal__date">{dateLabel}</span>
        </header>

        <textarea
          ref={textareaRef}
          className="mood-modal__input"
          placeholder="记录今天的心情、故事或想法…也可以只发图片"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
        />

        <section className="mood-modal__photos">
          <div className="mood-modal__photos-head">
            <span className="mood-modal__photos-label">日记图片</span>
            <span className="mood-modal__photos-count">
              {photos.length}/{MAX_JOURNAL_PHOTOS}
            </span>
          </div>

          <div className="mood-modal__photo-grid">
            {photos.map((url, index) => (
              <div key={url} className="mood-modal__photo-item">
                <img src={url} alt="" className="mood-modal__photo-thumb" />
                <button
                  type="button"
                  className="mood-modal__photo-remove"
                  onClick={() => onRemovePhoto(index)}
                  disabled={saving}
                  aria-label="移除图片"
                >
                  ×
                </button>
              </div>
            ))}

            {photos.length < MAX_JOURNAL_PHOTOS && (
              <button
                type="button"
                className="mood-modal__photo-add"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
              >
                <span aria-hidden>＋</span>
                <span>添加图片</span>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="mood-modal__file-input"
            onChange={(e) => {
              if (e.target.files?.length) onAddPhotos(e.target.files)
              e.target.value = ''
            }}
          />
        </section>

        <footer className="mood-modal__actions">
          <button type="button" className="mood-modal__btn" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button
            type="button"
            className="mood-modal__btn mood-modal__btn--primary"
            onClick={onSave}
            disabled={saving || !canSave}
          >
            {saving ? '分析中…' : '保存日记'}
          </button>
        </footer>
      </div>
    </div>
  )
}
