import { ArrowRightIcon, BookIcon, ClockIcon, FilmIcon, HeartIcon } from './Icons'
import { VOLUMES } from '../data/events'
import type { YearVolume } from '../data/types'
import { assetUrl, formatRuntime, pad2 } from '../lib/assets'
import { DEFAULT_SPEED_INDEX, SITE, SPEEDS } from '../lib/constants'
import { YearIndex } from './YearIndex'

interface IntroScreenProps {
  volume: YearVolume
  totalLikedCount: number
  onSelectYear: (year: number) => void
  onStart: () => void
  onOpenSources: () => void
  onClearLikes: () => void
}

export function IntroScreen({
  volume, totalLikedCount, onSelectYear, onStart, onOpenSources, onClearLikes,
}: IntroScreenProps) {
  const events = volume.events
  const runtime = formatRuntime(events.length * SPEEDS[DEFAULT_SPEED_INDEX])
  // Each volume's cover uses its April and March photographs, so picking a year
  // changes the cover as well as the copy.
  const coverEvent = events[3] ?? events[0]
  const looseEvent = events[2] ?? events[0]
  const totalMonths = VOLUMES.reduce((sum, item) => sum + item.events.length, 0)

  return (
    <div className="intro">
      <div className="intro-glow" aria-hidden="true" />
      <div className="intro-inner">
        <section className="cover-stage" aria-label="《人间月历》相册封面">
          <div className="cover-loose" aria-hidden="true">
            <img key={`loose-${volume.year}`} src={assetUrl(looseEvent.image.src)} alt="" />
            <span className="cover-loose-caption">{pad2(looseEvent.month)} 月 · {looseEvent.title}</span>
          </div>
          <div className="album-cover">
            <div className="cover-weave" aria-hidden="true" />
            <div className="cover-spine" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="cover-panel">
              <div className="cover-ornament" aria-hidden="true">
                <span />
                <i>✦</i>
                <span />
              </div>
              <p className="cover-years">{SITE.span}</p>
              <h1 className="cover-title">{SITE.name}</h1>
              <p className="cover-tagline">{SITE.tagline}</p>
              <div className="cover-photo">
                <img key={`cover-${volume.year}`} src={assetUrl(coverEvent.image.src)} alt="" draggable={false} />
                <span className="cover-photo-caption">
                  {coverEvent.title} · {volume.year}.{pad2(coverEvent.month)}
                </span>
              </div>
              <div className="cover-foot">
                <span>世纪影像相册</span>
                <span className="cover-vol">{volume.volume} · {volume.year}</span>
              </div>
            </div>
            <span className="cover-corner cover-corner-tl" aria-hidden="true" />
            <span className="cover-corner cover-corner-br" aria-hidden="true" />
          </div>
        </section>

        <section className="intro-copy">
          <p className="intro-eyebrow">
            <span className="eyebrow-rule" aria-hidden="true" />
            {SITE.latin} · {SITE.span}
          </p>
          <h2 className="intro-headline">
            一百零一年，
            <br />
            <em className="headline-long">一千二百一十二个月。</em>
          </h2>
          <p className="intro-lede">
            这是一部关于 1926—2026 的影像相册：每个月只选一件大事，用一张真实的照片、一个不超过十个字的标题、一句不超过二十个字的评论，记下它。我们相信，历史不只是年份与数字，更是无数普通人在具体日子里经历的悲欢与选择。
          </p>

          <div className="intro-trial volume-picker">
            <div className="trial-head">
              <span className="trial-mark" aria-hidden="true">全卷</span>
              <span className="trial-title">百年百卷 · 已收录</span>
              <span className="trial-count">{VOLUMES.length} 卷 · {totalMonths} 个月</span>
            </div>
            <YearIndex selectedYear={volume.year} onSelect={onSelectYear} />
            <p className="picker-current">
              <b>{volume.edition}</b> · {volume.intro}
            </p>
          </div>

          <div className="intro-cta">
            <button type="button" className="start-btn" onClick={onStart}>
              <span className="start-btn-icon" aria-hidden="true"><FilmIcon size={20} /></span>
              <span className="start-btn-label">启封放映</span>
              <ArrowRightIcon size={20} />
            </button>
            <div className="start-meta">
              <span className="start-meta-kicker">点击按钮后</span>
              <strong>观看{runtime}</strong>
              <span>{volume.edition} · {events.length} 页 · 默认每页 {SPEEDS[DEFAULT_SPEED_INDEX]} 秒</span>
            </div>
          </div>

          <p className="intro-hint">
            <span className="hint-item"><kbd>空格</kbd> 暂停细读</span>
            <span className="hint-item"><kbd>↑</kbd><kbd>↓</kbd> 快速翻页</span>
            <span className="hint-item"><HeartIcon size={13} /> 暂停时盖章点赞</span>
            <span className="hint-item"><ClockIcon size={13} /> 中途可调速度</span>
          </p>
          <p className="intro-privacy">
            所有点赞只保存在你的浏览器本机，不上传、不登录；放映结束后会汇成一张可下载的纪念卡。
          </p>

          <div className="intro-foot">
            <button type="button" className="text-link text-link-dark" onClick={onOpenSources}>
              <BookIcon size={15} /> 影像与资料来源
            </button>
            {totalLikedCount > 0 && (
              <span className="intro-returning">
                本机已珍藏 <b>{totalLikedCount}</b> 个瞬间
                <button type="button" className="text-link text-link-dark" onClick={onClearLikes}>清空</button>
              </span>
            )}
          </div>
        </section>
      </div>
      <footer className="intro-footer">
        <span>{SITE.name} · {SITE.tagline}</span>
        <span>百年百卷 / {SITE.span}</span>
      </footer>
    </div>
  )
}
