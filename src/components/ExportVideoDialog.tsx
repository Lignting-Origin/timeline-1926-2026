import { useEffect, useRef, useState } from 'react'
import type { VolumeGroup } from '../data/volumes'
import { exportVolumeVideo } from '../lib/videoExport'
import { CloseIcon } from './Icons'

interface ExportVideoDialogProps {
  open: boolean
  group: VolumeGroup
  onClose: () => void
}

type Status = 'idle' | 'running' | 'done' | 'error'

const SPEED_OPTIONS = [
  { seconds: 0.6, label: '0.6 秒/页 · 最快' },
  { seconds: 1, label: '1 秒/页 · 推荐' },
  { seconds: 1.5, label: '1.5 秒/页' },
  { seconds: 2, label: '2 秒/页' },
  { seconds: 3, label: '3 秒/页 · 标准节奏' },
]

function formatMinutes(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = Math.round(totalSeconds % 60)
  return s === 0 ? `约 ${m} 分钟` : `约 ${m} 分 ${s} 秒`
}

export function ExportVideoDialog({ open, group, onClose }: ExportVideoDialogProps) {
  const [secondsPerPage, setSecondsPerPage] = useState(1)
  const [status, setStatus] = useState<Status>('idle')
  const [done, setDone] = useState(0)
  const [error, setError] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort()
      abortRef.current = null
      setStatus('idle')
      setDone(0)
      setError('')
    }
  }, [open])

  if (!open) return null

  const total = group.events.length
  const totalSeconds = total * secondsPerPage

  const start = async () => {
    if (status === 'running') return
    const controller = new AbortController()
    abortRef.current = controller
    setStatus('running')
    setError('')
    setDone(0)
    try {
      const { blob, filename } = await exportVolumeVideo({
        group,
        secondsPerPage,
        signal: controller.signal,
        onProgress: (n) => setDone(n),
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 8000)
      setStatus('done')
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') {
        setStatus('idle')
      } else {
        console.error('Video export failed:', err)
        setError(err instanceof Error ? err.message : '导出失败')
        setStatus('error')
      }
    } finally {
      abortRef.current = null
    }
  }

  const cancel = () => {
    if (status === 'running') abortRef.current?.abort()
    else onClose()
  }

  return (
    <div className="dialog-backdrop" onMouseDown={() => { if (status !== 'running') onClose() }}>
      <div
        className="dialog-panel export-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="dialog-head">
          <div>
            <p className="dialog-kicker">快速导出视频 · {group.title} {group.start}—{group.end}</p>
            <h2 id="export-title">把这一卷录成视频</h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="关闭视频导出" disabled={status === 'running'}>
            <CloseIcon size={20} />
          </button>
        </header>
        <div className="dialog-body export-body">
          <p className="export-note">
            将本卷 20 年共 <b>{total}</b> 个月逐页录制成 WebM 视频，画面上带年份、月份、标题与评论，声音使用站内原创 BGM。浏览器实时录制，耗时约等于成片时长。
          </p>
          <label className="export-speed">
            <span>每页停留</span>
            <select
              value={secondsPerPage}
              onChange={(e) => setSecondsPerPage(Number(e.target.value))}
              disabled={status === 'running'}
            >
              {SPEED_OPTIONS.map((o) => <option key={o.seconds} value={o.seconds}>{o.label}</option>)}
            </select>
            <span className="export-estimate">预计时长 {formatMinutes(totalSeconds)}</span>
          </label>

          {status === 'running' && (
            <div className="export-progress" aria-live="polite">
              <div className="export-progress-bar"><i style={{ width: `${(done / total) * 100}%` }} /></div>
              <p>正在录制 {done} / {total} 页…请保持页面在前台，录制完成会自动下载。</p>
            </div>
          )}
          {status === 'done' && <p className="export-done">导出完成，视频已开始下载（WebM，可直接上传大多数自媒体平台；若平台只收 MP4，可用剪映等工具一键转码）。</p>}
          {status === 'error' && <p className="export-error">导出失败：{error}</p>}

          <div className="export-actions">
            {status === 'running' ? (
              <button type="button" className="ghost-btn" onClick={cancel}>取消录制</button>
            ) : (
              <>
                <button type="button" className="download-btn" onClick={start}>
                  {status === 'done' ? '重新导出' : '开始导出'}
                </button>
                <button type="button" className="ghost-btn" onClick={onClose}>关闭</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
