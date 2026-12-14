import type { CSSProperties } from 'react'
import type { HistoryEvent, YearVolume } from '../data/types'
import { assetUrl, pad2 } from '../lib/assets'
import { MONTHS_CN, MONTHS_EN, SITE, SPEEDS } from '../lib/constants'
import { Seal } from './Seal'
import {
  FasterIcon, HeartIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, SlowerIcon,
} from './Icons'

export type Direction = 'next' | 'prev'

const TILTS = [-1.15, 0.85, -0.65, 0.95, -0.8, 0.7, -1.05, 0.75, -0.6, 0.9, -0.85, 0.7]

interface PlayerScreenProps {
  volume: YearVolume
  events: HistoryEvent[]
  index: number
  paused: boolean
  speedIndex: number
  likedIds: ReadonlySet<string>
  direction: Direction
  toast: string | null
  onTogglePause: () => void
  onPrev: () => void
  onNext: () => void
  onSlower: () => void
  onFaster: () => void
  onJump: (index: number) => void
  onToggleLike: (id: string) => void
  onOpenYears: () => void
}

export function PlayerScreen({
  volume, events, index, paused, speedIndex, likedIds, direction, toast,
  onTogglePause, onPrev, onNext, onSlower, onFaster, onJump, onToggleLike, onOpenYears,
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

  return (
    <div className={`player ${paused ? 'is-paused' : ''}`} data-direction={direction}>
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
            aria-label={`切换年份卷（当前 ${volume.year} 年卷）`}
            title="切换年份卷"
          >
            <span>{SITE.name} · {volume.volume}</span>
            <span className="volume-switch-cue">换卷</span>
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
        <div className="photo-area">
          <div className={`photo-slide dir-${direction}`} key={ev.id}>
            <figure
              className="photo-mount"
              style={{ '--tilt': `${tilt}deg` } as CSSProperties}
            >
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
                <small>{isLiked ? '按 L 也可以取下这枚印章' : '只存本机 · 会印进你的纪念卡'}</small>
              </span>
            </button>
          </div>
        )}
      </main>

      <footer className="deck">
        <div className="timeline" role="group" aria-label="放映进度，点击可跳转">
          {events.map((e, i) => {
            const liked = likedIds.has(e.id)
            return (
              <button
                key={e.id}
                type="button"
                className={`tick ${i === index ? 'is-current' : ''} ${i < index ? 'is-past' : ''} ${liked ? 'is-liked' : ''}`}
                onClick={(e) => {
                  e.currentTarget.blur()
                  onJump(i)
                }}
                aria-label={`跳到 ${e.month} 月：${e.title}${liked ? '（已珍藏）' : ''}`}
                aria-current={i === index ? 'true' : undefined}
                title={`${e.month} 月 · ${e.title}`}
              >
                <span className="tick-bar" aria-hidden="true" />
                {liked && <span className="tick-heart" aria-hidden="true" />}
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
            data-tooltip="上一页 · ↑"
          >
            <PrevIcon size={21} />
          </button>
          <button
            type="button"
            className="ctrl-btn primary"
            onClick={onTogglePause}
            aria-label={paused ? '继续播放' : '暂停播放'}
            data-tooltip={paused ? '继续放映 · 空格' : '暂停细读 · 空格'}
          >
            {paused ? <PlayIcon size={25} /> : <PauseIcon size={23} />}
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onNext}
            disabled={atLast}
            aria-label={atLast ? '下一页（已是最后一页）' : '下一页'}
            data-tooltip={atLast ? '已是最后一页' : '下一页 · ↓'}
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

        <p className="shortcut-hint">
          <span className="hint-desktop">
            <kbd>空格</kbd> 暂停 / 继续 <i>·</i> <kbd>↑</kbd><kbd>↓</kbd> 翻页 <i>·</i> 暂停后按 <kbd>L</kbd> 盖章 <i>·</i> 点赞仅存本机
          </span>
          <span className="hint-mobile">暂停后可为这一页盖章 · 点赞仅存本机</span>
        </p>
      </footer>

      <div className={`toast ${toast ? 'is-visible' : ''}`} role="status" aria-live="polite">
        {toast ?? ''}
      </div>
    </div>
  )
}
