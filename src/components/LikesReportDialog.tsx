import { useEffect } from 'react'
import { VOLUMES } from '../data/events'
import { CloseIcon } from './Icons'
import { LikesReport } from './LikesReport'

interface LikesReportDialogProps {
  open: boolean
  likedIds: ReadonlySet<string>
  onClose: () => void
}

const ALL_EVENTS = VOLUMES.flatMap((v) => v.events)

/** Cover entry: aggregate every liked moment across all 100 years. */
export function LikesReportDialog({ open, likedIds, onClose }: LikesReportDialogProps) {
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

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <div
        className="dialog-panel report-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="global-report-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="dialog-head">
          <div>
            <p className="dialog-kicker">全局点赞报告 · 1927—2026</p>
            <h2 id="global-report-title">你的百年切片</h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="关闭全局点赞报告">
            <CloseIcon size={20} />
          </button>
        </header>
        <div className="dialog-body report-dialog-body">
          <LikesReport
            events={ALL_EVENTS}
            likedIds={likedIds}
            scopeLabel="全部年份 1927—2026"
            heading="百年点赞汇总报告"
          />
        </div>
      </div>
    </div>
  )
}
