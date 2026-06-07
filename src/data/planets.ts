export interface Planet {
  id: string
  level: number
  url: string
}

export const PLANETS: Planet[] = Array.from({ length: 10 }, (_, i) => {
  const level = i + 1
  const num = String(level).padStart(2, '0')
  return {
    id: `mood-${level}`,
    level,
    url: `/mood-planets/mood_sticker_${num}.png`,
  }
})

/** 心情指数 0-100 → 星球等级 1-10（递增） */
export function moodIndexToLevel(moodIndex: number): number {
  const index = Math.max(0, Math.min(100, Math.round(moodIndex)))
  return Math.min(10, Math.floor(index / 10) + 1)
}

export function getPlanetByLevel(level: number): Planet {
  const safe = Math.min(10, Math.max(1, Math.round(level)))
  return PLANETS[safe - 1]
}

export function getPlanetById(id: string): Planet | undefined {
  return PLANETS.find((p) => p.id === id)
}
