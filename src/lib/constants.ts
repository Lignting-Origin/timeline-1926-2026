/** Seconds per page, ordered from slowest to fastest. Default index = 3 → 3s. */
export const SPEEDS = [10, 7, 5, 3, 2] as const
export const DEFAULT_SPEED_INDEX = 3
export const STORAGE_KEY = 'renjian-yueli:likes:v1'

export const SITE = {
  name: '人间月历',
  latin: 'A CENTURY IN MONTHS',
  span: '1927—2026',
  startYear: 1927,
  endYear: 2026,
  tagline: '每月，一件大事',
} as const

export const MONTHS_CN = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'] as const
export const MONTHS_EN = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
] as const

/** Background music: an original, procedurally generated pentatonic ambience. */
export const MUSIC_TITLE = '月历 · 夜读'
