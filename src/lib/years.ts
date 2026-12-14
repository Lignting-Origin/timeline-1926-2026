import { SITE } from './constants'

const CN_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九']

/** 2026 → 二〇二六, used on the keepsake poster for a vintage year line. */
export function toCNYear(year: number): string {
  return String(year)
    .split('')
    .map((digit) => CN_DIGITS[Number(digit)] ?? digit)
    .join('')
}

export function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10
}

export function decadeLabel(decade: number): string {
  return `${decade}s`
}

/** 1926—2026 is a hundred and one years; the intro uses this when the archive is complete. */
export function isFullCentury(volumes: readonly { year: number }[]): boolean {
  return volumes.length === SITE.endYear - SITE.startYear + 1 && volumes[0]?.year === SITE.startYear && volumes[volumes.length - 1]?.year === SITE.endYear
}
