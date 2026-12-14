import { ArrowRightIcon, BookIcon, ClockIcon, FilmIcon, HeartIcon } from './Icons'
import type { YearVolume } from '../data/types'
import type { VolumeGroup } from '../data/volumes'
import { assetUrl, formatRuntime, pad2 } from '../lib/assets'
import { DEFAULT_SPEED_INDEX, SITE, SPEEDS } from '../lib/constants'
import { YearIndex } from './YearIndex'

interface IntroScreenProps {
  group: VolumeGroup
  volume: YearVolume
  totalLikedCount: number
  onSelectYear: (year: number) => void
  onSelectVolume: (group: VolumeGroup) => void
  onStart: () => void
  onOpenSources: () => void
  onClearLikes: () => void
  onOpenOverview: () => void
  onOpenReport: () => void
  onExportVideo: () => void
}

export function IntroScreen({
  group, volume, totalLikedCount, onSelectYear, onSelectVolume, onStart,
  onOpenSources, onClearLikes, onOpenOverview, onOpenReport, onExportVideo,
}: IntroScreenProps) {
  const events = volume.events
  const runtime = formatRuntime(group.events.length * SPEEDS[DEFAULT_SPEED_INDEX])
  // Each year's cover uses its April and March photographs.
  const coverEvent = events[3] ?? events[0]
  const looseEvent = events[2] ?? events[0]
  const totalMonths = group.events.length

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
              <i /><i /><i /><i />
            </div>
            <div className="cover-panel">
              <div className="cover-ornament" aria-hidden="true">
                <span /><i>✦</i><span />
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
                <span className="cover-vol">{group.title} · {volume.year}</span>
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
            一百年，
            <br />
            <em className="headline-long">一千二百个月。</em>
          </h2>
          <p className="intro-lede">
            这是一部关于 1927—2026 的影像相册：每 20 年一卷，共 5 卷、1200 个月。每个月只选一件大事，用一张照片、一个不超过十个字的标题、一句不超过二十个字的评论，记下它。我们相信，历史不只是年份与数字，更是无数普通人在具体日子里经历的悲欢与选择。
          </p>

          <div className="intro-trial volume-picker">
            <div className="trial-head">
              <span className="trial-mark" aria-hidden="true">五卷</span>
              <span className="trial-title">百年五卷 · 已收录</span>
              <span className="trial-count">5 卷 · 100 年 · 1200 个月</span>
            </div>
            <YearIndex selectedYear={volume.year} onSelect={onSelectYear} onSelectVolume={onSelectVolume} />
            <p className="picker-current">
              <b>{group.title} · {group.start}—{group.end}</b> · 已选 {volume.year} 年预览 · 点“启封放映”从本卷开头的 {group.years[0]?.year ?? group.start} 年一月开始逐月播放。
            </p>
          </div>

          <div className="intro-feature-row">
            <button type="button" className="feature-btn" onClick={onOpenOverview}>
              <FilmIcon size={16} />
              <span>每年速览</span>
              <small>一年 12 个月，一页看全</small>
            </button>
            <button type="button" className="feature-btn" onClick={onOpenReport}>
              <HeartIcon size={16} />
              <span>全局点赞报告</span>
              <small>{totalLikedCount > 0 ? `已珍藏 ${totalLikedCount} 个瞬间` : '看看你的时代人格'}</small>
            </button>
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
              <span>{group.title} · {group.start}—{group.end} · {totalMonths} 页 · 默认每页 {SPEEDS[DEFAULT_SPEED_INDEX]} 秒</span>
            </div>
          </div>

          <div className="intro-export-row">
            <button type="button" className="export-btn" onClick={onExportVideo}>
              <FilmIcon size={17} />
              <span>快速导出本卷视频</span>
              <small>WebM · 含 BGM · 自媒体发布</small>
            </button>
          </div>

          <p className="intro-hint">
            <span className="hint-item"><kbd>空格</kbd> 暂停细读</span>
            <span className="hint-item"><kbd>↑</kbd><kbd>↓</kbd> / 滚轮 翻页</span>
            <span className="hint-item"><kbd>Esc</kbd> 回封面</span>
            <span className="hint-item"><HeartIcon size={13} /> 暂停时盖章点赞</span>
          </p>
          <p className="intro-privacy">
            所有点赞只保存在你的浏览器本机，不上传、不登录；放映结束后会汇成你的文字切片、关键词云与时代人格报告。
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
            <span className="hint-item"><ClockIcon size={13} /> 后台自带原创 BGM</span>
          </div>
          <p className="intro-privacy">
            点右上角音符可以随时停止 / 恢复背景音乐。
          </p>
        </section>
      </div>
      <footer className="intro-footer">
        <span>{SITE.name} · {SITE.tagline}</span>
        <span>百年五卷 / {SITE.span}</span>
      </footer>
    </div>
  )
}
