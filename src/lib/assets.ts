/** Resolve a public-folder path so the build works at a domain root or any sub-path. */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || './'
  return `${base}${path.replace(/^\/+/, '')}`
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** 12 pages × 5s → “约 1 分钟”; 7s → “约 1 分 24 秒”. */
export function formatRuntime(seconds: number): string {
  if (seconds < 60) return `约 ${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (rest === 0) return `约 ${minutes} 分钟`
  return `约 ${minutes} 分 ${rest} 秒`
}

export function formatDateStamp(date = new Date()): string {
  return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`
}
