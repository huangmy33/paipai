import type { Planet } from '../data/planets'
import { getPlanetByLevel, moodIndexToLevel } from '../data/planets'

export function pickPlanetByMoodIndex(moodIndex: number): Planet {
  return getPlanetByLevel(moodIndexToLevel(moodIndex))
}
