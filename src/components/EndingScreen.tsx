import { useLayoutEffect, useRef, useState } from 'react'
import { toBlob } from 'html-to-image'
import type { YearVolume } from '../data/types'
import { assetUrl, formatDateStamp } from '../lib/assets'
import { BookIcon, DownloadIcon, NextIcon, ReplayIcon } from './Icons'
import { POSTER_HEIGHT, POSTER_WIDTH, Poster } from './Poster'

interface EndingScreenProps {
  volume: YearVolume
  likedIds: ReadonlySet<string>
  nextYear: number | null
  onReplay: () => void
  onHome: () => void
  onNextVolume?: () => void
  onOpenSources: () => void
  onClearLikes: () => void
}

type DownloadStatus = 'idle' | 'working' | 'done' | 'error'

export function EndingScreen({
  volume, likedIds, nextYear, onReplay, onHome, onNextVolume, onOpenSources, onClearLikes,
}: EndingScreenProps) {
  const events = volume.events
  const posterRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.72)
  const [status, setStatus] = useState<DownloadStatus>('idle')
  const likedCount = events.filter((e) => likedIds.has(e.id)).length

  useLayoutEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const update = () => {
      const width = el.clientWidth
      const wide = window.innerWidth >= 980
      const maxHeight = wide ? window.innerHeight - 140 : Number.POSITIVE_INFINITY
      const next = Math.min(width / POSTER_WIDTH, maxHeight / POSTER_HEIGHT, 1)
      setScale(Math.max(0.24, next))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  const handleDownload = async () => {
    const node = posterRef.current
    if (!node || status === 'working') return
    setStatus('working')
    try {
      // Make sure webfonts and images are fully ready before rasterising.
      if (document.fonts?.ready) await document.fonts.ready
      await Promise.all(
        events.map((ev) => {
          const img = new Image()
          img.src = assetUrl(ev.image.src)
          return img.decode().catch(() => undefined)
        }),
      )
      const blob = await toBlob(node, {
        pixelRatio: 2,
        cacheBust: false,
        backgroundColor: '#e6d9c0',
      })
      if (!blob) throw new Error('empty poster blob')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `人间月历-${volume.year}-我的时代切片.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 5000)
      setStatus('done')
    } catch (err) {
      console.error('Poster download failed:', err)
      setStatus('error')
    }
  }

  const statusText: Record<DownloadStatus, string> = {
    idle: '',
    working: '正在把十二个月冲洗成一张卡片…',
    done: '纪念卡已保存到你的下载文件夹。',
    error: '生成失败，请再点一次下载。',
  }

  return (
    <div className="ending">
      <div className="ending-glow" aria-hidden="true" />
      <div className="ending-inner">
        <section className="ending-copy">
          <p className="ending-kicker">
            <span className="eyebrow-rule" aria-hidden="true" />
            放映终了 · {volume.edition}
          </p>
          <h1 className="ending-title">
            这一卷，
            <br />
            <em>放完了。</em>
          </h1>
          <p className="ending-lede">
            {likedCount > 0 ? (
              <>十二个月翻过，你在 <b>{likedCount}</b> 个瞬间停驻，盖下了珍藏印。</>
            ) : (
              <>十二个月翻过，这一卷你没有盖下珍藏印。</>
            )}
          </p>
          <p className="ending-body">
            {likedCount > 0
              ? '我们把它们印成了这张纪念卡：有颜色的，是你亲手留下的刻度；其余的月份，仍安静地留在相册里。'
              : '这张纪念卡把十二个月都留了下来。再看一遍，也许会有某个瞬间值得你停一停。'}
          </p>

          <div className="ending-actions">
            <button
              type="button"
              className="download-btn"
              onClick={handleDownload}
              disabled={status === 'working'}
            >
              {status === 'working' ? (
                <span className="spinner" aria-hidden="true" />
              ) : (
                <DownloadIcon size={19} />
              )}
              <span>{status === 'working' ? '正在冲洗纪念卡…' : status === 'done' ? '再次下载纪念卡' : '下载纪念卡'}</span>
              <small>PNG · 高清</small>
            </button>
            <div className="ending-subactions">
              {nextYear !== null && onNextVolume && (
                <button type="button" className="ghost-btn ghost-btn-next" onClick={onNextVolume}>
                  <NextIcon size={16} /> 下一卷 · {nextYear}
                </button>
              )}
              <button type="button" className="ghost-btn" onClick={onReplay}>
                <ReplayIcon size={16} /> 再放一遍
              </button>
              <button type="button" className="ghost-btn" onClick={onHome}>
                回到封面
              </button>
            </div>
          </div>

          <p className={`download-status ${status}`} role="status" aria-live="polite">
            {statusText[status]}
          </p>

          <div className="ending-foot">
            <button type="button" className="text-link text-link-light" onClick={onOpenSources}>
              <BookIcon size={15} /> 影像与资料来源
            </button>
            {likedCount > 0 && (
              <button type="button" className="text-link text-link-light" onClick={onClearLikes}>
                清空本机珍藏
              </button>
            )}
          </div>
        </section>

        <section className="poster-col" aria-label="我的时代切片纪念卡">
          <div className="poster-viewport" ref={viewportRef}>
            <div className="poster-scaler" style={{ width: POSTER_WIDTH * scale, height: POSTER_HEIGHT * scale }}>
              <div className="poster-holder" style={{ transform: `scale(${scale})` }}>
                <Poster
                  ref={posterRef}
                  events={events}
                  likedIds={likedIds}
                  dateStamp={formatDateStamp()}
                  year={volume.year}
                  edition={volume.edition}
                />
              </div>
            </div>
          </div>
          <p className="poster-caption">放映纪念卡 · 可下载原图保存或分享</p>
        </section>
      </div>
    </div>
  )
}
