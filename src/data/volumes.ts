import { VOLUMES } from './events'
import type { HistoryEvent, YearVolume } from './types'

/** Five 20-year volumes covering 1927—2026 (1926 was deliberately dropped). */
export interface VolumeGroup {
  index: number
  id: string
  title: string
  start: number
  end: number
  years: YearVolume[]
  /** All 12 × 20 months, flattened in chronological order (240 pages). */
  events: HistoryEvent[]
}

const RANGES: Array<[number, number]> = [
  [1927, 1946],
  [1947, 1966],
  [1967, 1986],
  [1987, 2006],
  [2007, 2026],
]
const NUMERALS = ['一', '二', '三', '四', '五']

export const VOLUME_GROUPS: VolumeGroup[] = RANGES.map(([start, end], index) => {
  const years = VOLUMES.filter((v) => v.year >= start && v.year <= end)
  return {
    index,
    id: `vol-${index + 1}`,
    title: `第${NUMERALS[index]}卷`,
    start,
    end,
    years,
    events: years.flatMap((v) => v.events),
  }
})

export function groupOfYear(year: number): VolumeGroup {
  return VOLUME_GROUPS.find((g) => year >= g.start && year <= g.end) ?? VOLUME_GROUPS[VOLUME_GROUPS.length - 1]
}

export function groupByIndex(index: number): VolumeGroup {
  return VOLUME_GROUPS[index] ?? VOLUME_GROUPS[VOLUME_GROUPS.length - 1]
}

/** Index of the first month of a year inside its 20-year volume. */
export function firstIndexInGroup(group: VolumeGroup, year: number): number {
  const i = group.events.findIndex((e) => e.year === year && e.month === 1)
  return i < 0 ? 0 : i
}
