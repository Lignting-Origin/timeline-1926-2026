import { forwardRef } from 'react'
import type { HistoryEvent } from '../data/types'
import { assetUrl, pad2 } from '../lib/assets'
import { SITE } from '../lib/constants'
import { toCNYear } from '../lib/years'

export const POSTER_WIDTH = 820
export const POSTER_HEIGHT = 1024

interface PosterProps {
  events: HistoryEvent[]
  likedIds: ReadonlySet<string>
  dateStamp: string
  year: number
  edition: string
}

/**
 * The keepsake card. It is laid out at a fixed 820×1024 px so the DOM on screen
 * and the downloaded PNG (2×) share exactly the same composition.
 */
export const Poster = forwardRef<HTMLDivElement, PosterProps>(function Poster({ events, likedIds, dateStamp, year, edition }, ref) {
  const likedEvents = events.filter((e) => likedIds.has(e.id))
  const likedMonths = likedEvents.map((e) => pad2(e.month)).join(' / ')

  return (
    <div
      className="poster"
      ref={ref}
      role="img"
      aria-label={`${year} 年我的时代切片纪念卡：十二个月中珍藏了 ${likedEvents.length} 个瞬间`}
    >
      <div className="poster-grain" aria-hidden="true" />
      <div className="poster-frame" aria-hidden="true" />

      <div className="poster-inner">
        <header className="poster-head">
          <div className="poster-overline">
            <span>{SITE.name}</span>
            <i aria-hidden="true">◆</i>
            <span>{SITE.span}</span>
            <i aria-hidden="true">◆</i>
            <span>{edition}</span>
          </div>
          <h2 className="poster-title">我的时代切片</h2>
          <p className="poster-sub">{toCNYear(year)} · 十二个月，十二个瞬间</p>
        </header>

        <div className="poster-rule" aria-hidden="true"><span /></div>

        <div className="poster-grid">
          {events.map((ev) => {
            const liked = likedIds.has(ev.id)
            return (
              <div className={`poster-cell ${liked ? 'is-liked' : ''}`} key={ev.id}>
                <div className="poster-thumb">
                  <img
                    src={assetUrl(ev.image.src)}
                    alt=""
                    draggable={false}
                    style={ev.image.posterFocus ? { objectPosition: ev.image.posterFocus } : undefined}
                  />
                  {liked && <span className="poster-seal">珍藏</span>}
                </div>
                <div className="poster-cell-copy">
                  <span className="poster-month">{pad2(ev.month)} 月</span>
                  <span className="poster-small-title">{ev.title}</span>
                </div>
              </div>
            )
          })}
        </div>

        <p className="poster-note">有些月份属于世界，有些瞬间只属于你。</p>

        <footer className="poster-foot">
          <div className="poster-score">
            <span className="poster-score-num">{pad2(likedEvents.length)}</span>
            <span className="poster-score-copy">
              <strong>枚珍藏印</strong>
              <small>
                {likedEvents.length > 0
                  ? `已珍藏：${likedMonths} 月`
                  : '这一卷，你还没有盖下珍藏印'}
              </small>
            </span>
          </div>
          <div className="poster-stampbox" aria-hidden="true">
            <span>人间</span>
            <span>月历</span>
          </div>
        </footer>

        <div className="poster-footline">
          <span>放映于 {dateStamp} · 点赞仅存本机</span>
          <span>影像来源见网站 · 仅作历史展示</span>
        </div>
      </div>
    </div>
  )
})
