import { useRef, useEffect, useCallback } from 'react'
import './PlanetEffects.css'

export const STARLIGHT_ROTATION_THRESHOLD = 10

interface PlanetEffectsProps {
  active: boolean
  moodIndex: number
  moodNoteSaved: boolean
  starlightLevel: number
  allowScatter: boolean
  onScatter: () => void
  onMeteorShatter: () => void
}

type ParticleKind = 'starlight' | 'warm' | 'meteor' | 'shard' | 'pentastar'

const PENTASTAR_TARGET = 4

interface Particle {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  life: number
  maxLife: number
  angle?: number
  orbitRadius?: number
  orbitSpeed?: number
  orbitCx?: number
  orbitCy?: number
  twinkle?: number
  meteorId?: string
  rotation?: number
  wobblePhase?: number
  trailPoints?: { x: number; y: number }[]
}

const METEOR_IMAGE_URL = '/meteor/meteor-slide.png'

let meteorImagePromise: Promise<HTMLImageElement> | null = null

function loadMeteorImage(): Promise<HTMLImageElement> {
  if (!meteorImagePromise) {
    meteorImagePromise = new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load meteor image'))
      img.src = `${METEOR_IMAGE_URL}?v=2`
    })
  }
  return meteorImagePromise
}

function drawMeteorSprite(
  ctx: CanvasRenderingContext2D,
  p: Particle,
  img: HTMLImageElement,
  time: number,
) {
  const trail = p.trailPoints
  if (trail && trail.length > 2) {
    const head = trail[trail.length - 1]
    const tail = trail[0]
    const streak = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y)
    streak.addColorStop(0, 'rgba(50, 58, 78, 0)')
    streak.addColorStop(0.3, 'rgba(110, 125, 155, 0.15)')
    streak.addColorStop(0.65, 'rgba(170, 182, 205, 0.32)')
    streak.addColorStop(1, 'rgba(220, 228, 242, 0.48)')
    ctx.strokeStyle = streak
    ctx.lineWidth = p.size * 0.34
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tail.x, tail.y)
    for (let i = 1; i < trail.length; i++) {
      ctx.lineTo(trail[i].x, trail[i].y)
    }
    ctx.stroke()

    for (let i = 1; i < trail.length - 1; i += 2) {
      const t = i / trail.length
      const pt = trail[i]
      ctx.fillStyle = `rgba(190, 200, 220, ${t * 0.22})`
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, p.size * 0.07 * t, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const s = p.size
  const wobble = Math.sin(time * 0.004 + (p.meteorId?.length ?? 0)) * 0.06
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate((p.rotation ?? 0) + wobble)
  ctx.globalAlpha = p.alpha
  ctx.shadowBlur = 14
  ctx.shadowColor = 'rgba(100, 115, 145, 0.5)'
  ctx.drawImage(img, -s / 2, -s / 2, s, s)
  ctx.restore()
  ctx.globalAlpha = 1
  ctx.shadowBlur = 0
}

/** 星球外缘在画布坐标中约为 minDim 的 0.88 倍 */
const PLANET_EDGE = 0.88
const HALO_OUTER_MAX = 1.06

function randomOrbitRadius(levelBoost = 0): number {
  const spread = 0.06 + Math.min(levelBoost, 20) * 0.003
  const inner = PLANET_EDGE - 0.02
  const outer = Math.min(HALO_OUTER_MAX, PLANET_EDGE + spread + 0.08)
  return inner + Math.random() * (outer - inner)
}

function randomOrbitSpeed(radius: number): number {
  const base = 0.0018 + Math.random() * 0.0022
  const dir = Math.random() < 0.45 ? -1 : 1
  return base * dir * (0.9 + radius * 0.15)
}

function toStarlightOrbit(cx: number, cy: number, minDim: number, levelBoost = 0): Particle {
  const angle = Math.random() * Math.PI * 2
  const band = randomOrbitRadius(levelBoost)
  return {
    kind: 'starlight',
    x: cx + Math.cos(angle) * minDim * band,
    y: cy + Math.sin(angle) * minDim * band,
    vx: 0,
    vy: 0,
    size: 1.8 + Math.random() * 2.4,
    alpha: 0.55 + Math.random() * 0.45,
    life: 9999,
    maxLife: 9999,
    angle,
    orbitRadius: band,
    orbitSpeed: randomOrbitSpeed(band),
    orbitCx: cx,
    orbitCy: cy,
    twinkle: Math.random() * Math.PI * 2,
  }
}

function drawPentaStarShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  alpha: number,
  rotation: number,
  twinkle: number,
) {
  const innerR = outerR * 0.42
  const scale = 0.88 + Math.sin(twinkle) * 0.12
  const r = outerR * scale

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2
    const radius = i % 2 === 0 ? r : innerR * scale
    const px = Math.cos(angle) * radius
    const py = Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = `rgba(255, 208, 40, ${alpha})`
  ctx.shadowBlur = 14
  ctx.shadowColor = 'rgba(255, 190, 30, 0.85)'
  ctx.fill()
  ctx.restore()
  ctx.shadowBlur = 0
}

function pickPentaStarAngle(existingAngles: number[]): number {
  let best = Math.random() * Math.PI * 2
  let bestGap = 0
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = Math.random() * Math.PI * 2
    const gap =
      existingAngles.length === 0
        ? Math.PI
        : Math.min(...existingAngles.map((a) => {
            const d = Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a)))
            return d
          }))
    if (gap > bestGap) {
      bestGap = gap
      best = angle
    }
  }
  return best
}

function spawnPentaStar(cx: number, cy: number, minDim: number, existingAngles: number[]): Particle {
  const angle = pickPentaStarAngle(existingAngles)
  const band = PLANET_EDGE + 0.05 + Math.random() * 0.1
  return {
    kind: 'pentastar',
    x: cx + Math.cos(angle) * minDim * band,
    y: cy + Math.sin(angle) * minDim * band,
    vx: 0,
    vy: 0,
    size: 9 + Math.random() * 4,
    alpha: 0.92 + Math.random() * 0.08,
    life: 9999,
    maxLife: 9999,
    angle,
    orbitRadius: band,
    orbitCx: cx,
    orbitCy: cy,
    rotation: Math.random() * Math.PI * 2,
    wobblePhase: Math.random() * Math.PI * 2,
    twinkle: Math.random() * Math.PI * 2,
  }
}

function spawnWarmBurst(x: number, y: number, cx: number, cy: number): Particle[] {
  const count = 6 + Math.floor(Math.random() * 5)
  return Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2
    const band = randomOrbitRadius(8)
    return {
      kind: 'warm',
      x,
      y,
      vx: (Math.random() - 0.5) * 1.2,
      vy: (Math.random() - 0.5) * 1.2,
      size: 2 + Math.random() * 2.5,
      alpha: 0.85,
      life: 90 + Math.random() * 40,
      maxLife: 130,
      angle,
      orbitRadius: band,
      orbitSpeed: randomOrbitSpeed(band),
      orbitCx: cx,
      orbitCy: cy,
      twinkle: Math.random() * Math.PI * 2,
    }
  })
}

function spawnMeteor(_w: number, h: number, id: string): Particle {
  const slideAngle = 0.52 + Math.random() * 0.2
  const speed = 0.85 + Math.random() * 0.45
  const vx = Math.cos(slideAngle) * speed
  const vy = Math.sin(slideAngle) * speed
  const x = -40 - Math.random() * 60
  const y = h * (0.02 + Math.random() * 0.38)
  return {
    kind: 'meteor',
    x,
    y,
    vx,
    vy,
    size: 36 + Math.random() * 14,
    alpha: 0.95,
    life: 9999,
    maxLife: 9999,
    meteorId: id,
    rotation: slideAngle + Math.PI * 0.1,
    trailPoints: [
      { x: x - vx * 10, y: y - vy * 10 },
      { x: x - vx * 5, y: y - vy * 5 },
    ],
  }
}

function spawnShards(x: number, y: number, count = 10): Particle[] {
  return Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2
    const speed = 0.8 + Math.random() * 2.2
    return {
      kind: 'shard',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: 1.5 + Math.random() * 2.5,
      alpha: 0.9,
      life: 35 + Math.random() * 25,
      maxLife: 60,
    }
  })
}

function shatterPentaStar(
  x: number,
  y: number,
  cx: number,
  cy: number,
  levelBoost: number,
): Particle[] {
  return [
    ...spawnShards(x, y, 12),
    ...spawnWarmBurst(x, y, cx, cy).map((p) => ({
      ...p,
      orbitRadius: randomOrbitRadius(levelBoost),
      orbitSpeed: randomOrbitSpeed(randomOrbitRadius(levelBoost)),
    })),
  ]
}

export function PlanetEffects({
  active,
  moodIndex,
  moodNoteSaved,
  starlightLevel,
  allowScatter,
  onScatter,
  onMeteorShatter,
}: PlanetEffectsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const particlesRef = useRef<Particle[]>([])
  const frameRef = useRef<number>(0)
  const meteorTimerRef = useRef(0)
  const nextMeteorId = useRef(0)
  const onScatterRef = useRef(onScatter)
  const onMeteorShatterRef = useRef(onMeteorShatter)
  const moodIndexRef = useRef(moodIndex)
  const starlightLevelRef = useRef(starlightLevel)
  const allowScatterRef = useRef(allowScatter)
  const activeRef = useRef(active)
  const meteorImageRef = useRef<HTMLImageElement | null>(null)

  onScatterRef.current = onScatter
  onMeteorShatterRef.current = onMeteorShatter
  moodIndexRef.current = moodIndex
  starlightLevelRef.current = starlightLevel
  allowScatterRef.current = allowScatter
  activeRef.current = active

  const getCenter = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return { cx: 0, cy: 0, minDim: 0, w: 0, h: 0 }
    const w = canvas.width
    const h = canvas.height
    return { cx: w / 2, cy: h / 2, minDim: Math.min(w, h) / 2, w, h }
  }, [])

  useEffect(() => {
    for (const p of particlesRef.current) {
      if (p.kind === 'starlight' || p.kind === 'warm') {
        if ((p.orbitRadius ?? 0) < PLANET_EDGE - 0.05) {
          p.orbitRadius = randomOrbitRadius(starlightLevel)
          p.orbitSpeed = randomOrbitSpeed(p.orbitRadius)
        }
      }
    }
  }, [starlightLevel])

  useEffect(() => {
    loadMeteorImage()
      .then((img) => {
        meteorImageRef.current = img
      })
      .catch(() => {
        meteorImageRef.current = null
      })
  }, [])

  useEffect(() => {
    if (!active) {
      particlesRef.current = []
      return
    }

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

    const tick = (now: number) => {
      frameRef.current = requestAnimationFrame(tick)
      const dt = Math.min(32, now - last)
      last = now

      if (!activeRef.current) return

      const { cx, cy, minDim, w, h } = getCenter()
      if (w === 0) return

      const isLowMood = moodIndexRef.current < 60
      const particles = particlesRef.current

      if (isLowMood) {
        for (let i = particles.length - 1; i >= 0; i--) {
          const kind = particles[i].kind
          if (kind === 'starlight' || kind === 'warm' || kind === 'pentastar') {
            particles.splice(i, 1)
          }
        }
      } else {
        const targetStarlight = starlightLevelRef.current * 5
        while (particles.filter((p) => p.kind === 'starlight').length < targetStarlight) {
          particles.push(toStarlightOrbit(cx, cy, minDim, starlightLevelRef.current))
        }
      }

      if (allowScatterRef.current && !isLowMood) {
        const pentastars = particles.filter((p) => p.kind === 'pentastar')
        const existingAngles = pentastars.map((p) => p.angle ?? 0)
        while (pentastars.length < PENTASTAR_TARGET) {
          particles.push(spawnPentaStar(cx, cy, minDim, existingAngles))
          existingAngles.push(particles[particles.length - 1].angle ?? 0)
          pentastars.push(particles[particles.length - 1])
        }
      } else {
        for (let i = particles.length - 1; i >= 0; i--) {
          if (particles[i].kind === 'pentastar') particles.splice(i, 1)
        }
      }

      meteorTimerRef.current += dt
      if (
        moodNoteSaved &&
        meteorTimerRef.current > 9000 + Math.random() * 6000 &&
        !particles.some((p) => p.kind === 'meteor')
      ) {
        meteorTimerRef.current = 0
        nextMeteorId.current += 1
        particles.push(spawnMeteor(w, h, `m-${nextMeteorId.current}`))
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]

        if (p.kind === 'starlight' || (p.kind === 'warm' && p.life < p.maxLife * 0.55)) {
          p.angle = (p.angle ?? 0) + (p.orbitSpeed ?? 0.002) * dt
          const bob = Math.sin((p.angle ?? 0) * 2 + (p.twinkle ?? 0)) * 0.006
          const r = ((p.orbitRadius ?? PLANET_EDGE) + bob) * minDim
          p.x = cx + Math.cos(p.angle!) * r
          p.y = cy + Math.sin(p.angle!) * r
          p.orbitCx = cx
          p.orbitCy = cy
          p.twinkle = (p.twinkle ?? 0) + dt * 0.01
          if (p.kind === 'warm') {
            p.life -= dt * 0.08
            p.alpha = Math.max(0, p.life / p.maxLife) * 0.9
            if (p.life <= 0) {
              particles[i] = {
                ...toStarlightOrbit(p.orbitCx ?? cx, p.orbitCy ?? cy, minDim, starlightLevelRef.current),
              }
            }
          }
        } else if (p.kind === 'warm') {
          const angle = p.angle ?? Math.atan2(p.y - cy, p.x - cx)
          p.angle = angle
          const targetR = (p.orbitRadius ?? PLANET_EDGE) * minDim
          const tx = cx + Math.cos(angle) * targetR
          const ty = cy + Math.sin(angle) * targetR
          p.x += (tx - p.x) * 0.06 * (dt / 16)
          p.y += (ty - p.y) * 0.06 * (dt / 16)
          p.life -= dt * 0.06
          p.alpha = Math.max(0, p.life / p.maxLife)
          if (p.life <= 0) {
            particles[i] = toStarlightOrbit(p.orbitCx ?? cx, p.orbitCy ?? cy, minDim, starlightLevelRef.current)
          }
        } else if (p.kind === 'meteor') {
          if (!p.trailPoints) p.trailPoints = []
          p.trailPoints.push({ x: p.x, y: p.y })
          if (p.trailPoints.length > 14) p.trailPoints.shift()
          p.x += p.vx * (dt / 16)
          p.y += p.vy * (dt / 16)
          p.rotation = Math.atan2(p.vy, p.vx) + Math.PI * 0.1
          if (p.x > w + 50 || p.y > h + 50) {
            particles.splice(i, 1)
          }
        } else if (p.kind === 'pentastar') {
          p.wobblePhase = (p.wobblePhase ?? 0) + dt * 0.0018
          p.rotation = (p.rotation ?? 0) + dt * 0.0006
          p.twinkle = (p.twinkle ?? 0) + dt * 0.012
          const bob = Math.sin(p.wobblePhase) * 0.01
          const r = ((p.orbitRadius ?? PLANET_EDGE + 0.08) + bob) * minDim
          p.x = cx + Math.cos(p.angle ?? 0) * r
          p.y = cy + Math.sin(p.angle ?? 0) * r
          p.orbitCx = cx
          p.orbitCy = cy
        } else if (p.kind === 'shard') {
          p.x += p.vx * (dt / 16)
          p.y += p.vy * (dt / 16)
          p.vx *= 0.96
          p.vy *= 0.96
          p.life -= dt * 0.05
          p.alpha = Math.max(0, p.life / p.maxLife)
          if (p.life <= 0) particles.splice(i, 1)
        }
      }

      ctx.clearRect(0, 0, w, h)

      const drawParticle = (p: Particle) => {
        if (p.kind === 'starlight' || p.kind === 'warm') {
          const tw = 0.55 + Math.sin(p.twinkle ?? 0) * 0.45
          const warm = p.kind === 'warm'
          const orbitR = p.orbitRadius ?? PLANET_EDGE
          const edgeBoost = 1.1 + orbitR * 0.15
          ctx.fillStyle = warm
            ? `rgba(255, 210, 130, ${p.alpha * tw})`
            : `rgba(255, 230, 170, ${p.alpha * tw})`
          ctx.shadowBlur = warm ? 12 : 8 + orbitR * 6
          ctx.shadowColor = warm ? 'rgba(255, 180, 80, 0.8)' : 'rgba(255, 220, 140, 0.65)'
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size * tw * edgeBoost, 0, Math.PI * 2)
          ctx.fill()
          ctx.shadowBlur = 0
        } else if (p.kind === 'meteor') {
          const meteorImg = meteorImageRef.current
          if (meteorImg) {
            drawMeteorSprite(ctx, p, meteorImg, now)
          } else {
            ctx.fillStyle = `rgba(70, 75, 92, ${p.alpha})`
            ctx.beginPath()
            ctx.arc(p.x, p.y, p.size * 0.4, 0, Math.PI * 2)
            ctx.fill()
          }
        } else if (p.kind === 'pentastar') {
          drawPentaStarShape(ctx, p.x, p.y, p.size, p.alpha, p.rotation ?? 0, p.twinkle ?? 0)
        } else if (p.kind === 'shard') {
          ctx.fillStyle = `rgba(255, 210, 60, ${p.alpha})`
          ctx.shadowBlur = 6
          ctx.shadowColor = 'rgba(255, 180, 40, 0.6)'
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
          ctx.fill()
          ctx.shadowBlur = 0
        }
      }

      for (const p of particles) {
        if (p.kind !== 'pentastar') drawParticle(p)
      }
      for (const p of particles) {
        if (p.kind === 'pentastar') drawParticle(p)
      }
    }

    frameRef.current = requestAnimationFrame(tick)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(frameRef.current)
    }
  }, [active, getCenter, moodNoteSaved])

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!activeRef.current) return

    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height

    const meteorIdx = particlesRef.current.findIndex(
      (p) => p.kind === 'meteor' && Math.hypot(p.x - x, p.y - y) < p.size * 0.55,
    )
    if (meteorIdx >= 0) {
      const meteor = particlesRef.current[meteorIdx]
      particlesRef.current.splice(meteorIdx, 1)
      particlesRef.current.push(...spawnShards(meteor.x, meteor.y))
      onMeteorShatterRef.current()
      return
    }

    if (!allowScatterRef.current) return

    const { cx, cy } = getCenter()
    const starIdx = particlesRef.current.findIndex(
      (p) =>
        p.kind === 'pentastar' && Math.hypot(p.x - x, p.y - y) < p.size * 1.35,
    )
    if (starIdx < 0) return

    const star = particlesRef.current[starIdx]
    particlesRef.current.splice(starIdx, 1)
    particlesRef.current.push(
      ...shatterPentaStar(star.x, star.y, cx, cy, starlightLevelRef.current),
    )
    onScatterRef.current()
  }

  if (!active) return null

  return (
    <div
      ref={containerRef}
      className={[
        'planet-effects',
        allowScatter && 'planet-effects--interactive',
        moodNoteSaved && 'planet-effects--meteor',
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerDown={handlePointerDown}
    >
      <canvas ref={canvasRef} className="planet-effects__canvas" aria-hidden />
    </div>
  )
}
