import { useRef, useEffect, useCallback, useState } from 'react'
import './CloudEraser.css'

export const CLOUD_CLEAR_DONE = 85

interface CloudEraserProps {
  moodIndex: number
  savedMask: string | null
  initialClearPercent: number
  onMaskChange: (mask: string | null, clearPercent: number) => void
  onPlanetDoubleClick: () => void
  onClearPercentChange?: (percent: number) => void
  readOnly?: boolean
}

interface OrbitCloud {
  id: number
  angle: number
  orbitRadius: number
  size: number
  alpha: number
  orbitSpeed: number
  cleared: boolean
  fade: number
}

interface RainDrop {
  x: number
  y: number
  vx: number
  vy: number
  len: number
  alpha: number
  life: number
}

const BRUSH_RADIUS = 52
const CLOUD_EMOJI = '☁️'

function cloudCountForMood(moodIndex: number): number {
  const low = Math.max(0, Math.min(59, moodIndex))
  const t = (60 - low) / 60
  return Math.max(4, Math.min(10, Math.round(4 + t * 6)))
}

function rainIntensity(moodIndex: number): number {
  const low = Math.max(0, Math.min(59, moodIndex))
  return 0.35 + ((60 - low) / 60) * 0.85
}

function createClouds(moodIndex: number, clearedPercent: number): OrbitCloud[] {
  const total = cloudCountForMood(moodIndex)
  const clearedCount = Math.min(total, Math.floor((total * clearedPercent) / 100))
  return Array.from({ length: total }, (_, i) => ({
    id: i,
    angle: (i / total) * Math.PI * 2 + Math.random() * 0.35,
    orbitRadius: 0.78 + Math.random() * 0.1,
    size: 22 + Math.random() * 10,
    alpha: 0.82 + Math.random() * 0.18,
    orbitSpeed: (0.00035 + Math.random() * 0.00045) * (Math.random() < 0.4 ? -1 : 1),
    cleared: i < clearedCount,
    fade: i < clearedCount ? 0 : 1,
  }))
}

function measureClearPercent(clouds: OrbitCloud[]): number {
  if (clouds.length === 0) return 100
  const cleared = clouds.filter((c) => c.cleared || c.fade <= 0.05).length
  return Math.min(100, Math.round((cleared / clouds.length) * 100))
}

export function CloudEraser({
  moodIndex,
  initialClearPercent,
  onMaskChange,
  onPlanetDoubleClick,
  onClearPercentChange,
  readOnly = false,
}: CloudEraserProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const cloudsRef = useRef<OrbitCloud[]>([])
  const rainRef = useRef<RainDrop[]>([])
  const drawingRef = useRef(false)
  const doneRef = useRef(initialClearPercent >= CLOUD_CLEAR_DONE)
  const saveTimerRef = useRef<number | null>(null)
  const onMaskChangeRef = useRef(onMaskChange)
  const onClearPercentChangeRef = useRef(onClearPercentChange)
  const moodIndexRef = useRef(moodIndex)
  const frameRef = useRef(0)
  const [done, setDone] = useState(initialClearPercent >= CLOUD_CLEAR_DONE)

  onMaskChangeRef.current = onMaskChange
  onClearPercentChangeRef.current = onClearPercentChange
  moodIndexRef.current = moodIndex
  doneRef.current = done

  const finishClear = useCallback(() => {
    doneRef.current = true
    setDone(true)
    onClearPercentChangeRef.current?.(CLOUD_CLEAR_DONE)
    onMaskChangeRef.current(null, CLOUD_CLEAR_DONE)
  }, [])

  const updatePercent = useCallback(
    (percent: number) => {
      onClearPercentChangeRef.current?.(percent)
      if (percent >= CLOUD_CLEAR_DONE) {
        finishClear()
      }
    },
    [finishClear],
  )

  const persistProgress = useCallback((percent: number) => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      onMaskChangeRef.current(null, percent)
    }, 150)
  }, [])

  const clearCloudsNear = useCallback(
    (x: number, y: number, minDim: number, cx: number, cy: number) => {
      let changed = false
      for (const cloud of cloudsRef.current) {
        if (cloud.cleared || cloud.fade <= 0.05) continue
        const r = cloud.orbitRadius * minDim
        const px = cx + Math.cos(cloud.angle) * r
        const py = cy + Math.sin(cloud.angle) * r
        if (Math.hypot(px - x, py - y) < BRUSH_RADIUS + cloud.size * 0.35) {
          cloud.cleared = true
          changed = true
        }
      }
      if (!changed) return
      const percent = measureClearPercent(cloudsRef.current)
      updatePercent(percent)
      persistProgress(percent)
    },
    [persistProgress, updatePercent],
  )

  useEffect(() => {
    if (initialClearPercent >= CLOUD_CLEAR_DONE) {
      doneRef.current = true
      setDone(true)
      return
    }

    doneRef.current = false
    setDone(false)
    cloudsRef.current = createClouds(moodIndex, initialClearPercent)
    rainRef.current = []
  }, [moodIndex, initialClearPercent])

  useEffect(() => {
    if (done) return

    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const resize = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      if (w === 0 || h === 0) return
      canvas.width = w
      canvas.height = h
    }
    resize()

    const ro = new ResizeObserver(resize)
    ro.observe(container)

    const ctx = canvas.getContext('2d')
    if (!ctx) return () => ro.disconnect()

    let last = performance.now()
    let rainTimer = 0

    const tick = (now: number) => {
      frameRef.current = requestAnimationFrame(tick)
      if (doneRef.current) return

      const dt = Math.min(32, now - last)
      last = now

      const w = canvas.width
      const h = canvas.height
      if (w === 0) return

      const cx = w / 2
      const cy = h / 2
      const minDim = Math.min(w, h) / 2
      const clouds = cloudsRef.current
      const rain = rainRef.current
      const intensity = rainIntensity(moodIndexRef.current)

      for (const cloud of clouds) {
        if (!cloud.cleared) {
          cloud.angle += cloud.orbitSpeed * dt
        } else {
          cloud.fade = Math.max(0, cloud.fade - dt * 0.004)
        }
      }

      rainTimer += dt
      const activeClouds = clouds.filter((c) => !c.cleared && c.fade > 0.08)
      if (rainTimer > 80 / intensity && activeClouds.length > 0) {
        rainTimer = 0
        const picks = Math.ceil(intensity * 2)
        for (let i = 0; i < picks; i++) {
          const cloud = activeClouds[Math.floor(Math.random() * activeClouds.length)]
          const r = cloud.orbitRadius * minDim
          const px = cx + Math.cos(cloud.angle) * r
          const py = cy + Math.sin(cloud.angle) * r
          const toCenter = Math.atan2(cy - py, cx - px)
          const speed = 1.4 + Math.random() * 1.8
          rain.push({
            x: px + (Math.random() - 0.5) * cloud.size * 0.5,
            y: py + cloud.size * 0.2,
            vx: Math.cos(toCenter) * speed * 0.25 + (Math.random() - 0.5) * 0.3,
            vy: Math.sin(toCenter) * speed * 0.25 + speed * 0.85,
            len: 7 + Math.random() * 11,
            alpha: 0.25 + Math.random() * 0.35,
            life: 1,
          })
        }
      }

      for (let i = rain.length - 1; i >= 0; i--) {
        const drop = rain[i]
        drop.x += drop.vx * (dt / 16)
        drop.y += drop.vy * (dt / 16)
        drop.life -= dt * 0.0012
        if (drop.life <= 0 || drop.y > h + 20 || Math.hypot(drop.x - cx, drop.y - cy) < minDim * 0.55) {
          rain.splice(i, 1)
        }
      }

      if (rain.length > 120) rain.splice(0, rain.length - 120)

      ctx.clearRect(0, 0, w, h)

      for (const drop of rain) {
        ctx.strokeStyle = `rgba(140, 165, 195, ${drop.alpha * drop.life})`
        ctx.lineWidth = 1.2
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(drop.x, drop.y)
        ctx.lineTo(drop.x - drop.vx * 1.5, drop.y - drop.len)
        ctx.stroke()
      }

      for (const cloud of clouds) {
        if (cloud.fade <= 0.02) continue
        const r = cloud.orbitRadius * minDim
        const px = cx + Math.cos(cloud.angle) * r
        const py = cy + Math.sin(cloud.angle) * r
        const alpha = cloud.alpha * cloud.fade
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.font = `${cloud.size}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.shadowBlur = 10
        ctx.shadowColor = 'rgba(80, 100, 130, 0.45)'
        ctx.fillText(CLOUD_EMOJI, px, py)
        ctx.restore()
      }
    }

    frameRef.current = requestAnimationFrame(tick)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(frameRef.current)
    }
  }, [done])

  const eraseAt = useCallback(
    (clientX: number, clientY: number) => {
      if (doneRef.current) return
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const x = ((clientX - rect.left) / rect.width) * canvas.width
      const y = ((clientY - rect.top) / rect.height) * canvas.height
      const minDim = Math.min(canvas.width, canvas.height) / 2
      clearCloudsNear(x, y, minDim, canvas.width / 2, canvas.height / 2)
    },
    [clearCloudsNear],
  )

  const handlePointerDown = (e: React.PointerEvent) => {
    if (readOnly) return
    if (doneRef.current) return
    drawingRef.current = true
    canvasRef.current?.setPointerCapture(e.pointerId)
    eraseAt(e.clientX, e.clientY)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drawingRef.current || doneRef.current) return
    eraseAt(e.clientX, e.clientY)
  }

  const handlePointerUp = () => {
    drawingRef.current = false
  }

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (readOnly) return
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    if (Math.hypot(x, y) < 0.22) onPlanetDoubleClick()
  }

  if (done) return null

  return (
    <div className={`cloud-eraser ${readOnly ? 'cloud-eraser--readonly' : ''}`} ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="cloud-eraser__canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        aria-label={readOnly ? '历史乌云效果' : '滑动驱散环绕乌云'}
      />
    </div>
  )
}
