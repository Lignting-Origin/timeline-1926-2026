import { useEffect, useMemo, useRef } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type { HistoryEvent } from '../data/types'
import type { VolumeGroup } from '../data/volumes'
import { assetUrl, pad2 } from '../lib/assets'
import { MONTHS_CN, MONTHS_EN, SITE, SPEEDS } from '../lib/constants'
import { scoreEvent, topDimensions } from '../lib/profile'
import { Seal } from './Seal'
import {
  FasterIcon, HeartIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, SlowerIcon,
} from './Icons'

export type Direction = 'next' | 'prev'

const TILTS = [-1.15, 0.85, -0.65, 0.95, -0.8, 0.7, -1.05, 0.75, -0.6, 0.9, -0.85, 0.7]

interface PlayerScreenProps {
  group: VolumeGroup
  events: HistoryEvent[]
  index: number
  paused: boolean
  speedIndex: number
  likedIds: ReadonlySet<string>
  direction: Direction
  toast: string | null
  onTogglePause: () => void
  onPause: () => void
  onPrev: () => void
  onNext: () => void
  onSlower: () => void
  onFaster: () => void
  onJump: (index: number) => void
  onToggleLike: (id: string) => void
  onOpenYears: () => void
}

export function PlayerScreen({
  group, events, index, paused, speedIndex, likedIds, direction, toast,
  onTogglePause, onPause, onPrev, onNext, onSlower, onFaster, onJump, onToggleLike, onOpenYears,
}: PlayerScreenProps) {
  const ev = events[index]
  const monthCN = MONTHS_CN[ev.month - 1]
  const monthEN = MONTHS_EN[ev.month - 1]
  const isLiked = likedIds.has(ev.id)
  const speed = SPEEDS[speedIndex]
  const atFirst = index === 0
  const atLast = index === events.length - 1
  const atSlowest = speedIndex === 0
  const atFastest = speedIndex === SPEEDS.length - 1
  const tilt = TILTS[index % TILTS.length]
  const rootRef = useRef<HTMLDivElement>(null)
  const figureRef = useRef<HTMLElement>(null)
  const lastWheel = useRef(0)

  // Mouse-wheel / trackpad vertical scrolling flips pages.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const target = e.target as Element | null
      if (target?.closest('.archive-layer')) return
      if (Math.abs(e.deltaY) < 4) return
      e.preventDefault()
      const now = performance.now()
      if (now - lastWheel.current < 480) return
      lastWheel.current = now
      if (e.deltaY > 0) onNext()
      else onPrev()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [onNext, onPrev])

  const yearRows = useMemo(() => group.years.map((v) => {
    const firstIndex = events.findIndex((e) => e.year === v.year)
    const lastIndex = events.map((e) => e.year).lastIndexOf(v.year)
    return {
      year: v.year,
      firstIndex,
      lastIndex,
      liked: v.events.some((e) => likedIds.has(e.id)),
    }
  }), [group, events, likedIds])

  const scores = useMemo(() => scoreEvent(ev), [ev])
  const topScores = useMemo(() => topDimensions(scores, 3), [scores])

  const handleTilt = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return
    const el = figureRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    el.style.setProperty('--ry', `${(px * 14).toFixed(2)}deg`)
    el.style.setProperty('--rx', `${(py * -10).toFixed(2)}deg`)
    el.style.setProperty('--glare-x', `${((px + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--glare-y', `${((py + 0.5) * 100).toFixed(1)}%`)
  }
  const resetTilt = () => {
    const el = figureRef.current
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }

  return (
    <div ref={rootRef} className={`player ${paused ? 'is-paused' : ''}`} data-direction={direction}>
      <div className="album-spine" aria-hidden="true" />
      <div className="paper-grain" aria-hidden="true" />

      <header className="topbar">
        <div className="date-block" key={ev.id}>
          <span className="date-year">{ev.year}</span>
          <span className="date-rule" aria-hidden="true" />
          <span className="date-month-wrap">
            <span className="date-month">{monthCN}</span>
            <span className="date-month-en">{pad2(ev.month)} · {monthEN}</span>
          </span>
          <span className="sr-only">当前显示：{ev.year} 年 {ev.month} 月</span>
        </div>
        <div className="top-meta">
          <button
            type="button"
            className="volume-switch"
            onClick={onOpenYears}
            aria-label={`选择年份 / 换卷（当前${group.title} ${group.start}—${group.end}）`}
            title="选择年份 / 换卷"
          >
            <span>{SITE.name} · {group.title} {group.start}—{group.end}</span>
            <span className="volume-switch-cue">选年</span>
          </button>
          <div className="meta-row">
            <span className="speed-chip" key={speed} title="当前翻页速度">
              每页 <b>{speed}</b> 秒
            </span>
            <span className="counter" aria-label={`第 ${index + 1} 页，共 ${events.length} 页`}>
              <b>{pad2(index + 1)}</b><i>/</i><span>{pad2(events.length)}</span>
            </span>
          </div>
        </div>
      </header>

      <main className="stage">
        <div className="photo-area" onClick={() => { if (!paused) onPause() }} title={paused ? undefined : '点击图片暂停'}>
          <div className={`photo-slide dir-${direction}`} key={ev.id}>
            <figure
              ref={figureRef}
              className="photo-mount"
              style={{ '--tilt': `${tilt}deg` } as CSSProperties}
              onPointerMove={handleTilt}
              onPointerLeave={resetTilt}
            >
              <span className="photo-glare" aria-hidden="true" />
              <span className="photo-corner photo-corner-tl" aria-hidden="true" />
              <span className="photo-corner photo-corner-tr" aria-hidden="true" />
              <span className="photo-corner photo-corner-bl" aria-hidden="true" />
              <span className="photo-corner photo-corner-br" aria-hidden="true" />
              <span className="photo-tape" aria-hidden="true" />
              <img
                src={assetUrl(ev.image.src)}
                alt={ev.image.alt}
                draggable={false}
                decoding="async"
              />
              {isLiked && !paused && <Seal className="photo-seal" />}
            </figure>
          </div>
        </div>

        <div className="captions" aria-hidden={paused ? true : undefined}>
          <div className="caption-slide" key={ev.id}>
            <div className="title-block">
              <div className="kicker">
                <span className="kicker-line" aria-hidden="true" />
                本月纪事
                <span className="kicker-no">No. {pad2(ev.month)}</span>
              </div>
              <h1 className="event-title">{ev.title}</h1>
            </div>
            <blockquote className="quote-block">
              <p className="event-quote">
                <span className="quote-mark" aria-hidden="true">“</span>
                {ev.quote}
                <span className="quote-mark" aria-hidden="true">”</span>
              </p>
              <cite className="event-cite">
                —— {ev.commenter}
                {ev.commenterRole && <span className="cite-role">{ev.commenterRole}</span>}
              </cite>
            </blockquote>
          </div>
        </div>

        {paused && (
          <div className="archive-layer" role="region" aria-label="事件始末">
            <div className="archive-wrap">
              <article
                className="archive-card"
                key={ev.id}
                tabIndex={0}
                aria-label={`${ev.year} 年 ${ev.month} 月事件始末：${ev.title}`}
              >
                <header className="archive-head">
                  <span className="archive-kicker">档案 · 事件始末</span>
                  <span className="archive-date">{ev.year} 年 {ev.month} 月 · {ev.title}</span>
                </header>
                <div className="archive-rule" aria-hidden="true" />
                <p className="archive-body">{ev.summary}</p>
                {ev.also && (
                  <p className="archive-also">
                    <span className="also-label">{ev.also.label}</span>
                    {ev.also.text}
                  </p>
                )}
                <div className="archive-scores" aria-label="时代人格维度分数">
                  <span className="archive-scores-label">时代人格刻度</span>
                  {topScores.map(({ dim, score }) => (
                    <span className="score-chip" key={dim.id} title={dim.blurb}>
                      {dim.label} <b>{score}</b>
                    </span>
                  ))}
                </div>
                <footer className="archive-foot">
                  <span className="archive-credit">
                    图：{[ev.image.credit, ev.image.dateLabel !== '资料图' ? ev.image.dateLabel : null, ev.image.kind === 'file' ? '资料图' : null].filter(Boolean).join(' · ')}
                  </span>
                  <span className="archive-resume"><kbd>空格</kbd> 继续放映</span>
                </footer>
              </article>
              {isLiked && <Seal className="archive-seal" />}
            </div>

            <button
              type="button"
              className={`stamp-dock ${isLiked ? 'is-liked' : ''}`}
              onClick={() => onToggleLike(ev.id)}
              aria-pressed={isLiked}
              aria-label={isLiked ? '取消珍藏这个瞬间' : '盖章珍藏这个瞬间（点赞）'}
            >
              <span className="stamp-disc">
                <HeartIcon size={15} filled={isLiked} />
                <span>珍藏</span>
              </span>
              <span className="stamp-copy">
                <strong>{isLiked ? '已盖章珍藏 · 再次点击取下' : '为这一页盖章点赞'}</strong>
                <small>{isLiked ? '按 L 也可以取下这枚印章' : '只存本机 · 会印进你的文字切片与人格报告'}</small>
              </span>
            </button>
          </div>
        )}
      </main>

      <footer className="deck">
        <div className="timeline timeline-years" role="group" aria-label="本卷 20 年放映进度，点击可跳到该年">
          {yearRows.map((row) => {
            const current = ev.year === row.year
            const past = index > row.lastIndex
            return (
              <button
                key={row.year}
                type="button"
                className={`tick year-tick ${current ? 'is-current' : ''} ${past ? 'is-past' : ''} ${row.liked ? 'is-liked' : ''}`}
                onClick={(e) => {
                  e.currentTarget.blur()
                  onJump(Math.max(0, row.firstIndex))
                }}
                aria-label={`跳到 ${row.year} 年：${group.title}${row.liked ? '（该年有珍藏）' : ''}`}
                aria-current={current ? 'true' : undefined}
                title={`${row.year} 年`}
              >
                <span className="tick-bar" aria-hidden="true" />
                <span className="year-tick-label">{String(row.year).slice(2)}</span>
                {row.liked && <span className="tick-heart" aria-hidden="true" />}
              </button>
            )
          })}
        </div>

        <div className="control-row" role="group" aria-label="放映控制">
          <button
            type="button"
            className="ctrl-btn"
            onClick={onSlower}
            disabled={atSlowest}
            aria-label="降低速度"
            data-tooltip="降低速度 · 每页更久"
          >
            <SlowerIcon size={21} />
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onPrev}
            disabled={atFirst}
            aria-label="上一页"
            data-tooltip="上一页 · ↑ / 滚轮向上"
          >
            <PrevIcon size={21} />
          </button>
          <button
            type="button"
            className="ctrl-btn primary"
            onClick={onTogglePause}
            aria-label={paused ? '继续播放' : '暂停播放'}
            data-tooltip={paused ? '继续放映 · 空格' : '暂停细读 · 空格 / 点击图片'}
          >
            {paused ? <PlayIcon size={25} /> : <PauseIcon size={23} />}
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onNext}
            disabled={atLast}
            aria-label={atLast ? '下一页（已是最后一页）' : '下一页'}
            data-tooltip={atLast ? '已是最后一页' : '下一页 · ↓ / 滚轮向下'}
          >
            <NextIcon size={21} />
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onFaster}
            disabled={atFastest}
            aria-label="增快速度"
            data-tooltip="增快速度 · 每页更快"
          >
            <FasterIcon size={20} />
          </button>
        </div>

        {paused && (
          <button type="button" className="paused-year-btn" onClick={onOpenYears}>
            选择年份 / 换卷
          </button>
        )}

        <p className="shortcut-hint">
          <span className="hint-desktop">
            <kbd>空格</kbd> 暂停 / 继续 <i>·</i> <kbd>↑</kbd><kbd>↓</kbd> / 滚轮 翻页 <i>·</i> <kbd>Esc</kbd> 回封面 <i>·</i> 暂停后按 <kbd>L</kbd> 盖章 <i>·</i> 点击图片暂停
          </span>
          <span className="hint-mobile">点击图片暂停 · 暂停后可盖章或选年 · Esc 回封面</span>
        </p>
      </footer>

      <div className={`toast ${toast ? 'is-visible' : ''}`} role="status" aria-live="polite">
        {toast ?? ''}
      </div>
    </div>
  )
}
