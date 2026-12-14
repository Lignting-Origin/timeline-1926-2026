import { STORAGE_KEY } from './constants'

/** Likes live only in this browser's localStorage — no network, no account. */
export function loadLikes(validIds: ReadonlySet<string>): Set<string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id)))
  } catch {
    return new Set()
  }
}

export function saveLikes(ids: Iterable<string>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]))
  } catch {
    // Storage can be unavailable in private mode; the in-memory state still works for this visit.
  }
}

export function clearStoredLikes(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}
