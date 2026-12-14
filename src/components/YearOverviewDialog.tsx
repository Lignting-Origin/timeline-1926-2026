import { useEffect, useState } from 'react'
import { assetUrl, pad2 } from '../lib/assets'
import { CloseIcon } from './Icons'
import { YearIndex } from './YearIndex'
import { getVolume } from '../data/events'

interface YearOverviewDialogProps {
  open: boolean
  initialYear: number
  likedIds: ReadonlySet<string>
  onClose: () => void
  onStartYear: (year: number) => void
}

/** “每年速览”: all 12 months of one year gathered on a single stamp-sheet page. */
export function YearOverviewDialog({ open, initialYear, likedIds, onClose, onStartYear }: YearOverviewDialogProps) {
  const [year, setYear] = useState(initialYear)

  useEffect(() => {
    if (open) setYear(initialYear)
  }, [open, initialYear])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const volume = getVolume(year)
  if (!volume) return null

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <div
        className="dialog-panel overview-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="overview-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="dialog-head">
          <div>
            <p className="dialog-kicker">每年速览 · 十二个月一页</p>
            <h2 id="overview-title">{year} 年速览</h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="关闭每年速览">
            <CloseIcon size={20} />
          </button>
        </header>
        <div className="dialog-body overview-body">
          <YearIndex selectedYear={year} onSelect={setYear} />
          <div className="overview-grid">
            {volume.events.map((ev) => {
              const liked = likedIds.has(ev.id)
              return (
                <div className={`overview-cell ${liked ? 'is-liked' : ''}`} key={ev.id}>
                  <div className="overview-thumb">
                    <img src={assetUrl(ev.image.src)} alt={ev.image.alt} loading="lazy" />
                    {liked && <span className="overview-seal">珍藏</span>}
                  </div>
                  <div className="overview-cell-copy">
                    <span className="overview-month">{pad2(ev.month)} 月</span>
                    <span className="overview-title">{ev.title}</span>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="overview-actions">
            <button type="button" className="download-btn" onClick={() => onStartYear(year)}>
              从 {year} 年开始放映
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
