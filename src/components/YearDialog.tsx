import { useEffect, useRef } from 'react'
import { YEARS } from '../data/events'
import { SITE } from '../lib/constants'
import { CloseIcon } from './Icons'
import { YearIndex } from './YearIndex'

interface YearDialogProps {
  open: boolean
  selectedYear: number
  onClose: () => void
  onSelect: (year: number) => void
}

/** Switch volumes mid-screening without losing the album's place as a year-by-year set. */
export function YearDialog({ open, selectedYear, onClose, onSelect }: YearDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="dialog-backdrop year-dialog-backdrop" onMouseDown={onClose}>
      <div
        className="dialog-panel year-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="year-dialog-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="dialog-head">
          <div>
            <p className="dialog-kicker">百年五卷 · 换卷 / 选年</p>
            <h2 id="year-dialog-title">选一卷，继续翻</h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="关闭年份选择" ref={closeRef}>
            <CloseIcon size={20} />
          </button>
        </header>

        <div className="dialog-body">
          <p className="year-dialog-note">
            {SITE.startYear}—{SITE.endYear}，每 20 年一卷，共 5 卷、{YEARS.length} 个年份、{YEARS.length * 12} 个月。选定年份后，将从该年一月接着放映。
          </p>
          <YearIndex className="year-index-dialog" selectedYear={selectedYear} onSelect={onSelect} />
        </div>
      </div>
    </div>
  )
}
