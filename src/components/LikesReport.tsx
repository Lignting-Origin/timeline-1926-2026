import type { HistoryEvent } from '../data/types'
import { pad2 } from '../lib/assets'
import { analyzeLikes, topDimensions } from '../lib/profile'

interface LikesReportProps {
  events: HistoryEvent[]
  likedIds: ReadonlySet<string>
  scopeLabel: string
  heading?: string
  showEventList?: boolean
}

const CLOUD_COLORS = ['#d9b979', '#e6d3a3', '#b9925a', '#f0e0bd', '#c9a15f', '#a8c0b0', '#d7c4a0', '#e2bf88']

export function LikesReport({ events, likedIds, scopeLabel, heading = '我的时代人格报告', showEventList = true }: LikesReportProps) {
  const report = analyzeLikes(events, likedIds)
  const maxWeight = Math.max(...report.keywords.map((k) => k.weight), 1)

  return (
    <section className="likes-report" aria-label={`${scopeLabel} 点赞汇总与时代人格报告`}>
      <header className="report-head">
        <p className="report-kicker">心理测评式汇总 · {scopeLabel}</p>
        <h2 className="report-title">{heading}</h2>
        <p className="report-lede">
          {report.count > 0
            ? `你珍藏了 ${report.count} 个瞬间。我们把每个事件按七类“时代人格”维度打了分，再汇总成这一份只属于你的报告。`
            : '还没有珍藏任何瞬间。暂停时点击“盖章珍藏”，这份报告就会慢慢显现。'}
        </p>
      </header>

      {report.count === 0 ? (
        <div className="report-empty">
          <p>空白的报告也是一张切片：你还没有为哪一年、哪一个月停下。回去翻翻看？</p>
        </div>
      ) : (
        <>
          <div className="report-dims" aria-label="七类维度平均分">
            {report.ranked.map(({ dim, score }) => (
              <div className="report-dim-row" key={dim.id}>
                <span className="report-dim-label" title={dim.blurb}>{dim.label}</span>
                <span className="report-dim-bar" aria-hidden="true">
                  <i style={{ width: `${Math.min(100, (score / 10) * 100)}%` }} />
                </span>
                <span className="report-dim-score">{score.toFixed(1)}</span>
              </div>
            ))}
          </div>

          <div className="report-archetype">
            <p className="report-archetype-kicker">你的时代人格类型</p>
            <h3 className="report-archetype-title">{report.archetype.title}</h3>
            <p className="report-archetype-body">{report.archetype.summary}</p>
          </div>

          <div className="report-cloud">
            <h3 className="report-section-title">点赞标题的关键词云</h3>
            {report.keywords.length > 0 ? (
              <div className="word-cloud" role="img" aria-label="由你点赞的事件标题生成的关键词云">
                {report.keywords.map((k, i) => {
                  const size = 14 + Math.round((k.weight / maxWeight) * 30)
                  const rotate = [-8, 3, -3, 6, 0, -5, 4][i % 7]
                  return (
                    <span
                      key={k.word}
                      className="cloud-word"
                      title={`${k.word} · 出现 ${k.count} 次`}
                      style={{
                        fontSize: `${size}px`,
                        color: CLOUD_COLORS[i % CLOUD_COLORS.length],
                        transform: `rotate(${rotate}deg)`,
                      }}
                    >
                      {k.word}
                    </span>
                  )
                })}
              </div>
            ) : (
              <p className="report-empty-line">点赞标题太短，暂时还拼不出关键词云。</p>
            )}
          </div>

          {showEventList && (
            <div className="report-likes">
              <h3 className="report-section-title">你点赞的瞬间（{report.count}）</h3>
              <ol className="report-likes-list">
                {report.liked.map((ev) => {
                  const top = topDimensions(report.eventScores[ev.id], 2)
                  return (
                    <li key={ev.id} className="report-like-item">
                      <span className="report-like-date">{ev.year}.{pad2(ev.month)}</span>
                      <span className="report-like-title">{ev.title}</span>
                      <span className="report-like-tags">
                        {top.map(({ dim, score }) => (
                          <span className="score-chip" key={dim.id}>{dim.label} <b>{score}</b></span>
                        ))}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
        </>
      )}
    </section>
  )
}
