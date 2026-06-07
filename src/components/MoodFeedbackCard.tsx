import type { MoodAiFeedback } from '../types'
import './MoodFeedbackCard.css'

interface MoodFeedbackCardProps {
  feedback: MoodAiFeedback | null
  loading: boolean
  onDismiss?: () => void
}

export function MoodFeedbackCard({ feedback, loading, onDismiss }: MoodFeedbackCardProps) {
  if (!loading && !feedback) return null

  return (
    <section
      className={['mood-feedback', loading && 'mood-feedback--loading'].filter(Boolean).join(' ')}
      aria-live="polite"
      aria-busy={loading}
    >
      <header className="mood-feedback__header">
        <h3 className="mood-feedback__label">AI 综合反馈</h3>
        {feedback && onDismiss && (
          <button type="button" className="mood-feedback__close" onClick={onDismiss} aria-label="收起">
            ×
          </button>
        )}
      </header>

      {loading ? (
        <div className="mood-feedback__loading">
          <span className="mood-feedback__spinner" aria-hidden />
          <p>正在结合自拍与文字综合分析…</p>
        </div>
      ) : feedback ? (
        <div className="mood-feedback__body">
          <h4 className="mood-feedback__title">{feedback.title}</h4>
          <p className="mood-feedback__summary">{feedback.summary}</p>
          <dl className="mood-feedback__details">
            <div className="mood-feedback__row">
              <dt>看见你</dt>
              <dd>{feedback.insight}</dd>
            </div>
            <div className="mood-feedback__row">
              <dt>小建议</dt>
              <dd>{feedback.suggestion}</dd>
            </div>
            <div className="mood-feedback__row">
              <dt>想对你说</dt>
              <dd>{feedback.encouragement}</dd>
            </div>
          </dl>
          {feedback.tags.length > 0 && (
            <div className="mood-feedback__tags">
              {feedback.tags.map((tag) => (
                <span key={tag} className="mood-feedback__tag">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
