import { useEffect } from 'react'
import './SharePreviewModal.css'

interface SharePreviewModalProps {
  open: boolean
  previewUrl: string | null
  loading: boolean
  error: string | null
  saving: boolean
  copying: boolean
  onClose: () => void
  onSave: () => void
  onCopy: () => void
}

export function SharePreviewModal({
  open,
  previewUrl,
  loading,
  error,
  saving,
  copying,
  onClose,
  onSave,
  onCopy,
}: SharePreviewModalProps) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading && !saving && !copying) onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, loading, saving, copying, onClose])

  if (!open) return null

  const busy = saving || copying

  return (
    <div className="share-modal__backdrop" onClick={busy || loading ? undefined : onClose}>
      <div
        className="share-modal"
        role="dialog"
        aria-labelledby="share-modal-title"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="share-modal__header">
          <h2 id="share-modal-title" className="share-modal__title">
            分享预览
          </h2>
          <button
            type="button"
            className="share-modal__close"
            onClick={onClose}
            disabled={loading || busy}
            aria-label="关闭"
          >
            ×
          </button>
        </header>

        <div className="share-modal__preview">
          {loading && (
            <div className="share-modal__loading">
              <span className="share-modal__spinner" aria-hidden />
              <p>正在生成分享图…</p>
            </div>
          )}
          {!loading && error && (
            <div className="share-modal__error">
              <p>{error}</p>
            </div>
          )}
          {!loading && previewUrl && (
            <img
              src={previewUrl}
              alt="分享图预览"
              className="share-modal__image"
            />
          )}
        </div>

        {!loading && previewUrl && (
          <div className="share-modal__actions">
            <button
              type="button"
              className="share-modal__btn share-modal__btn--primary"
              onClick={onSave}
              disabled={busy}
            >
              {saving ? '保存中…' : '保存到本地'}
            </button>
            <button
              type="button"
              className="share-modal__btn"
              onClick={onCopy}
              disabled={busy}
            >
              {copying ? '复制中…' : '复制到剪贴板'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
