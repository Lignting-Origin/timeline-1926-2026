import type { YearVolume } from './types'

/**
 * Every year volume lives in src/data/events/<year>.json. Vite's glob import
 * picks up new volumes automatically, so adding a year never requires editing
 * this file (the data checks ensure the archive stays complete).
 */
const modules = import.meta.glob<{ default: YearVolume }>('./events/*.json', { eager: true })

export const VOLUMES: YearVolume[] = Object.values(modules)
  .map((m) => m.default)
  .sort((a, b) => a.year - b.year)

export const YEARS: number[] = VOLUMES.map((v) => v.year)

/** The archive opens on the newest volume; readers can choose any year on the cover. */
export const DEFAULT_YEAR = 2026

export function getVolume(year: number): YearVolume | undefined {
  return VOLUMES.find((v) => v.year === year)
}

export function nextYearOf(year: number): number | null {
  const current = YEARS.indexOf(year)
  if (current < 0 || current >= YEARS.length - 1) return null
  return YEARS[current + 1]
}

export const ALL_EVENT_IDS: ReadonlySet<string> = new Set(
  VOLUMES.flatMap((volume) => volume.events.map((event) => event.id)),
)

export const TOTAL_MONTHS = VOLUMES.reduce((sum, volume) => sum + volume.events.length, 0)
