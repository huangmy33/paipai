import { STICKERS } from '../data/stickers'
import './StickerPanel.css'

interface StickerPanelProps {
  onStickerTap: (stickerId: string, emoji: string) => void
  highlightStickerId?: string
  disabled?: boolean
}

export function StickerPanel({ onStickerTap, highlightStickerId, disabled }: StickerPanelProps) {
  const categories = [...new Set(STICKERS.map((s) => s.category))]

  const handleDragStart = (e: React.DragEvent, stickerId: string, emoji: string) => {
    e.dataTransfer.setData('stickerId', stickerId)
    e.dataTransfer.setData('emoji', emoji)
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <div className={`sticker-panel ${disabled ? 'sticker-panel--disabled' : ''}`}>
      <div className="sticker-panel__header">
        <h2 className="sticker-panel__title">可替换贴纸表</h2>
        <span className="sticker-panel__hint">
          {disabled ? '查看历史时不可编辑' : '可划动 · 拖拽或点击添加'}
        </span>
      </div>

      <div className="sticker-panel__scroll">
        {categories.map((cat) => (
          <section key={cat} className="sticker-panel__group">
            <h3 className="sticker-panel__category">{cat}</h3>
            <div className="sticker-panel__grid">
              {STICKERS.filter((s) => s.category === cat).map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  className={[
                    'sticker-panel__item',
                    highlightStickerId === sticker.id && 'sticker-panel__item--highlight',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  draggable={!disabled}
                  onDragStart={(e) => {
                    if (disabled) {
                      e.preventDefault()
                      return
                    }
                    handleDragStart(e, sticker.id, sticker.emoji)
                  }}
                  onClick={() => {
                    if (!disabled) onStickerTap(sticker.id, sticker.emoji)
                  }}
                  title={sticker.label}
                >
                  <span className="sticker-panel__emoji">{sticker.emoji}</span>
                  <span className="sticker-panel__label">{sticker.label}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
