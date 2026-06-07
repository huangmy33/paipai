import { useRef, useState, useCallback, useEffect, useMemo } from 'react'
import type { MentalOutlook, PlacedSticker } from '../types'
import { isJournalSaved } from '../utils/journal'
import { CloudEraser, CLOUD_CLEAR_DONE } from './CloudEraser'
import { CloudIntroNarrative } from './CloudIntroNarrative'
import { PlanetEffects, STARLIGHT_ROTATION_THRESHOLD } from './PlanetEffects'
import {
  copyPlanetBlobToClipboard,
  defaultPlanetFilename,
  downloadPlanetBlob,
} from '../utils/exportPlanetImage'
import { renderJournalShareBlob } from '../utils/renderJournalShareImage'
import { SharePreviewModal } from './SharePreviewModal'
import './PlanetCanvas.css'
import './SharePreviewModal.css'
import './CloudIntroNarrative.css'

interface PlanetCanvasProps {
  outlook: MentalOutlook | null
  planetUrl: string | null
  stickers: PlacedSticker[]
  analyzing: boolean
  cloudMask: string | null
  cloudClearPercent: number
  cloudIntroSeen: boolean
  moodNote: string
  journalPhotos: string[]
  starlightLevel: number
  onCloudMaskChange: (mask: string | null, clearPercent: number) => void
  onCloudIntroComplete: () => void
  onStarlightScatter: () => void
  onMeteorShatter: () => void
  onStickerMove: (uid: string, x: number, y: number) => void
  onStickerRemove: (uid: string) => void
  onDropSticker: (stickerId: string, emoji: string, x: number, y: number) => void
  onPlanetDoubleClick: () => void
  dateKey?: string
  exportKey?: string
  createdAt?: string
  readOnly?: boolean
}

export function PlanetCanvas({
  outlook,
  planetUrl,
  stickers,
  analyzing,
  cloudMask,
  cloudClearPercent,
  cloudIntroSeen,
  moodNote,
  journalPhotos,
  starlightLevel,
  onCloudMaskChange,
  onCloudIntroComplete,
  onStarlightScatter,
  onMeteorShatter,
  onStickerMove,
  onStickerRemove,
  onDropSticker,
  onPlanetDoubleClick,
  dateKey,
  exportKey,
  createdAt,
  readOnly = false,
}: PlanetCanvasProps) {
  const areaRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const [draggingUid, setDraggingUid] = useState<string | null>(null)
  const [liveClearPercent, setLiveClearPercent] = useState(cloudClearPercent)
  const [introPhase, setIntroPhase] = useState<'idle' | 'narrative' | 'entering' | 'done'>('idle')
  const [shareOpen, setShareOpen] = useState(false)
  const [shareLoading, setShareLoading] = useState(false)
  const [shareError, setShareError] = useState<string | null>(null)
  const [sharePreviewUrl, setSharePreviewUrl] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'save' | 'copy' | null>(null)
  const shareBlobRef = useRef<Blob | null>(null)

  useEffect(() => {
    setLiveClearPercent(cloudClearPercent)
  }, [cloudClearPercent])

  const isUnknown = !planetUrl
  const journalSaved = isJournalSaved({ moodNote, journalPhotos })

  const canHaveClouds =
    !isUnknown && !analyzing && outlook !== null && outlook.moodIndex < 60
  const cloudsCleared = cloudClearPercent >= CLOUD_CLEAR_DONE
  const showCloudEraser = canHaveClouds && !cloudsCleared
  const shouldPlayCloudIntro =
    showCloudEraser &&
    !cloudIntroSeen &&
    cloudClearPercent === 0 &&
    !cloudMask

  useEffect(() => {
    if (!shouldPlayCloudIntro) {
      setIntroPhase('done')
      return
    }

    setIntroPhase('narrative')
    const enterTimer = window.setTimeout(() => {
      setIntroPhase('entering')
      onCloudIntroComplete()
    }, 2500)
    const doneTimer = window.setTimeout(() => {
      setIntroPhase('done')
    }, 3700)

    return () => {
      window.clearTimeout(enterTimer)
      window.clearTimeout(doneTimer)
    }
    // 仅在新星球/低分出现时触发，避免 cloudIntroSeen 更新打断动画
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planetUrl, outlook?.moodIndex])

  const showNarrative = introPhase === 'narrative'
  const cloudsVisible =
    showCloudEraser && (introPhase === 'entering' || introPhase === 'done' || cloudIntroSeen)
  const displayClearPercent = showCloudEraser ? liveClearPercent : cloudClearPercent

  const moodHighEnough = (outlook?.moodIndex ?? 0) >= 60
  const allowScatter =
    journalSaved && moodHighEnough && !showCloudEraser && !isUnknown && !analyzing
  const effectsActive =
    !isUnknown && !analyzing && journalSaved && moodHighEnough && !showNarrative
  const slowRotation = starlightLevel >= STARLIGHT_ROTATION_THRESHOLD
  const haloBoost = Math.min(starlightLevel, 20)

  const getRelativePos = useCallback((clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect()
    if (!rect) return { x: 50, y: 50 }
    const x = ((clientX - rect.left) / rect.width) * 100
    const y = ((clientY - rect.top) / rect.height) * 100
    return {
      x: Math.max(5, Math.min(95, x)),
      y: Math.max(5, Math.min(95, y)),
    }
  }, [])

  const handleDragOver = (e: React.DragEvent) => {
    if (readOnly) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = (e: React.DragEvent) => {
    if (readOnly) return
    e.preventDefault()
    const stickerId = e.dataTransfer.getData('stickerId')
    const emoji = e.dataTransfer.getData('emoji')
    if (!stickerId || !emoji) return
    const { x, y } = getRelativePos(e.clientX, e.clientY)
    onDropSticker(stickerId, emoji, x, y)
  }

  const handleStickerPointerDown = (uid: string, e: React.PointerEvent) => {
    if (readOnly) return
    e.preventDefault()
    e.stopPropagation()
    setDraggingUid(uid)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingUid) return
    const { x, y } = getRelativePos(e.clientX, e.clientY)
    onStickerMove(draggingUid, x, y)
  }

  const handlePointerUp = () => setDraggingUid(null)

  const handleCloudMaskChange = useCallback(
    (mask: string | null, clearPercent: number) => {
      const finalPercent =
        clearPercent >= CLOUD_CLEAR_DONE ? CLOUD_CLEAR_DONE : clearPercent
      setLiveClearPercent(finalPercent)
      onCloudMaskChange(mask, finalPercent)
    },
    [onCloudMaskChange],
  )

  const baseGlow = outlook?.colors.glow ?? 'rgba(107, 114, 128, 0.25)'
  const glowStyle = useMemo(() => {
    if (isUnknown) return { boxShadow: 'none' as const }
    const warm = `rgba(255, 210, 130, ${0.12 + haloBoost * 0.025})`
    const outer = `rgba(255, 190, 100, ${0.08 + haloBoost * 0.018})`
    const layers = [`0 0 60px 20px ${baseGlow}`]
    if (haloBoost > 0) {
      layers.push(`0 0 ${40 + haloBoost * 6}px ${12 + haloBoost * 2}px ${warm}`)
    }
    if (haloBoost >= 8) {
      layers.push(`0 0 ${80 + haloBoost * 8}px ${24 + haloBoost * 3}px ${outer}`)
    }
    return { boxShadow: layers.join(', ') }
  }, [baseGlow, haloBoost, isUnknown])

  const hintText = useMemo(() => {
    if (readOnly && !isUnknown && !analyzing) return '正在查看历史记录，仅可浏览'
    if (isUnknown || analyzing || showNarrative) return null
    if (showCloudEraser && cloudsVisible) return '滑动驱散环绕星球的乌云 ☁️ · 雨停后双击星球写日记'
    if (!journalSaved) return '双击星球，写下今日日记'
    if (allowScatter && !slowRotation) return '点击星球周围的黄色五角星，让它化作环绕星光'
    if (allowScatter && slowRotation) return '星光环绕中 · 静静看星球缓缓转动 · 点击五角星或陨石'
    return null
  }, [readOnly, isUnknown, analyzing, showNarrative, showCloudEraser, cloudsVisible, journalSaved, allowScatter, slowRotation])

  const closeShareModal = useCallback(() => {
    setShareOpen(false)
    setShareLoading(false)
    setShareError(null)
    setSharePreviewUrl((url) => {
      if (url) URL.revokeObjectURL(url)
      return null
    })
    shareBlobRef.current = null
  }, [])

  const handleOpenShare = useCallback(async () => {
    if (!planetUrl || analyzing || shareLoading) return

    setShareOpen(true)
    setShareLoading(true)
    setShareError(null)
    setSharePreviewUrl((url) => {
      if (url) URL.revokeObjectURL(url)
      return null
    })
    shareBlobRef.current = null

    try {
      const blob = await renderJournalShareBlob({
        planetUrl,
        moodNote,
        journalPhotos,
        outlook,
        stickers,
        starlightLevel,
        createdAt,
      })
      shareBlobRef.current = blob
      setSharePreviewUrl(URL.createObjectURL(blob))
    } catch (err) {
      setShareError(err instanceof Error ? err.message : '生成失败，请重试')
    } finally {
      setShareLoading(false)
    }
  }, [
    planetUrl,
    analyzing,
    shareLoading,
    moodNote,
    journalPhotos,
    outlook,
    stickers,
    starlightLevel,
    createdAt,
  ])

  const handleSaveImage = useCallback(async () => {
    const blob = shareBlobRef.current
    if (!blob || exporting) return
    setExporting('save')
    try {
      downloadPlanetBlob(blob, defaultPlanetFilename(exportKey ?? dateKey))
    } catch (err) {
      setShareError(err instanceof Error ? err.message : '保存失败，请重试')
    } finally {
      setExporting(null)
    }
  }, [exporting, exportKey, dateKey])

  const handleCopyImage = useCallback(async () => {
    const blob = shareBlobRef.current
    if (!blob || exporting) return
    setExporting('copy')
    try {
      await copyPlanetBlobToClipboard(blob)
    } catch (err) {
      setShareError(err instanceof Error ? err.message : '复制失败，请重试')
    } finally {
      setExporting(null)
    }
  }, [exporting])

  const canExport =
    !isUnknown && !analyzing && journalSaved && !showCloudEraser

  useEffect(() => {
    return () => {
      if (sharePreviewUrl) URL.revokeObjectURL(sharePreviewUrl)
    }
  }, [sharePreviewUrl])

  return (
    <div
      ref={areaRef}
      className={[
        'planet-display',
        analyzing && 'analyzing',
        isUnknown && 'unknown',
        showCloudEraser && cloudsVisible && 'has-clouds',
        showNarrative && 'in-cloud-intro',
        introPhase === 'entering' && 'clouds-entering',
        allowScatter && 'can-scatter',
        slowRotation && 'slow-spin',
        haloBoost >= 8 && 'has-halo',
        readOnly && 'readonly',
      ]
        .filter(Boolean)
        .join(' ')}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <div className="planet-display__stars" aria-hidden />

      {canExport && (
        <div className="planet-display__export-actions">
          <button
            type="button"
            className="planet-display__export-btn planet-display__export-btn--primary"
            onClick={handleOpenShare}
            disabled={shareLoading}
            title="生成并预览分享图"
          >
            {shareLoading ? '生成中…' : '一键分享'}
          </button>
        </div>
      )}

      <SharePreviewModal
        open={shareOpen}
        previewUrl={sharePreviewUrl}
        loading={shareLoading}
        error={shareError}
        saving={exporting === 'save'}
        copying={exporting === 'copy'}
        onClose={closeShareModal}
        onSave={handleSaveImage}
        onCopy={handleCopyImage}
      />

      {hintText && <p className="planet-display__hint">{hintText}</p>}

      <div className="planet-display__stage">
        {showNarrative && <CloudIntroNarrative />}
        <div className="planet-display__frame" ref={frameRef}>
          <div className="planet-display__glow" style={glowStyle} aria-hidden />

          <div
            className="planet-display__planet"
            onDoubleClick={readOnly || showCloudEraser ? undefined : onPlanetDoubleClick}
            title={
              readOnly
                ? '历史记录，仅可浏览'
                : isUnknown
                  ? '上传自拍解锁你的星球'
                  : '双击写今日日记'
            }
          >
            {isUnknown ? (
              <div className="planet-display__unknown">
                <span className="planet-display__unknown-mark">?</span>
                <span className="planet-display__unknown-hint">上传自拍解锁星球</span>
              </div>
            ) : (
              <img
                src={planetUrl}
                alt="心情星球"
                className="planet-display__planet-img"
                draggable={false}
              />
            )}
            {analyzing && (
              <div className="planet-display__scan">
                <span>正在分析并生成专属星球…</span>
              </div>
            )}
          </div>

          {effectsActive && outlook && (
            <PlanetEffects
              active
              moodIndex={outlook.moodIndex}
              moodNoteSaved={journalSaved}
              starlightLevel={starlightLevel}
              allowScatter={allowScatter && !readOnly}
              onScatter={readOnly ? () => {} : onStarlightScatter}
              onMeteorShatter={readOnly ? () => {} : onMeteorShatter}
            />
          )}

          {cloudsVisible && (
            <CloudEraser
              moodIndex={outlook!.moodIndex}
              savedMask={cloudMask}
              initialClearPercent={cloudClearPercent}
              onMaskChange={handleCloudMaskChange}
              onPlanetDoubleClick={onPlanetDoubleClick}
              onClearPercentChange={setLiveClearPercent}
              readOnly={readOnly}
            />
          )}

          {stickers.map((s) => (
            <button
              key={s.uid}
              type="button"
              className={`planet-display__sticker ${draggingUid === s.uid ? 'dragging' : ''}`}
              style={{
                left: `${s.x}%`,
                top: `${s.y}%`,
                fontSize: `${s.scale * 28}px`,
              }}
              onPointerDown={(e) => handleStickerPointerDown(s.uid, e)}
              onDoubleClick={readOnly ? undefined : () => onStickerRemove(s.uid)}
              title={readOnly ? s.emoji : '拖动移动，双击移除'}
            >
              {s.emoji}
            </button>
          ))}
        </div>
      </div>

      <div className="planet-display__footer">
        {outlook && !analyzing && (
          <div className="planet-display__info">
            <span className="planet-display__mood-name">{outlook.mood}</span>
            <span className="planet-display__energy">心情指数 {outlook.moodIndex}</span>
          </div>
        )}

        {allowScatter && starlightLevel > 0 && (
          <span className="planet-display__starlight-status">
            积攒星光 {starlightLevel}/{STARLIGHT_ROTATION_THRESHOLD}
            {slowRotation ? ' · 星球慢转已开启' : ''}
          </span>
        )}

        {showCloudEraser && cloudsVisible && (
          <div className="planet-display__cloud-progress">
            <div className="planet-display__cloud-progress-bar">
              <div
                className="planet-display__cloud-progress-fill"
                style={{ width: `${displayClearPercent}%` }}
              />
            </div>
            <span className="planet-display__cloud-progress-text">
              乌云驱散 {displayClearPercent}%
            </span>
          </div>
        )}

        {outlook && outlook.tags.length > 0 && (
          <div className="planet-display__meta">
            {outlook.tags.map((tag) => (
              <span key={tag} className="planet-display__tag">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

    </div>
  )
}
