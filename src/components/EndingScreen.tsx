import { useState } from 'react'
import type { VolumeGroup } from '../data/volumes'
import { pad2 } from '../lib/assets'
import { analyzeLikes, DIMENSIONS } from '../lib/profile'
import { BookIcon, DownloadIcon, NextIcon, ReplayIcon } from './Icons'
import { LikesReport } from './LikesReport'

interface EndingScreenProps {
  group: VolumeGroup
  likedIds: ReadonlySet<string>
  nextGroup: VolumeGroup | null
  onReplay: () => void
  onHome: () => void
  onNextVolume?: () => void
  onOpenSources: () => void
  onClearLikes: () => void
}

export function EndingScreen({
  group, likedIds, nextGroup, onReplay, onHome, onNextVolume, onOpenSources, onClearLikes,
}: EndingScreenProps) {
  const [downloaded, setDownloaded] = useState(false)
  const likedCount = group.events.filter((e) => likedIds.has(e.id)).length

  const handleDownloadText = () => {
    const report = analyzeLikes(group.events, likedIds)
    const lines: string[] = []
    lines.push(`人间月历 · ${group.title} ${group.start}—${group.end} · 我的时代切片报告`)
    lines.push(`点赞瞬间：${report.count} 个`)
    lines.push('')
    lines.push(`时代人格：${report.archetype.title}`)
    lines.push(report.archetype.summary)
    lines.push('')
    lines.push('维度平均分：')
    for (const dim of DIMENSIONS) lines.push(`- ${dim.label}：${report.averages[dim.id].toFixed(1)} / 10`)
    lines.push('')
    lines.push('关键词：' + report.keywords.map((k) => k.word).join('、'))
    lines.push('')
    lines.push('点赞的事件：')
    for (const ev of report.liked) lines.push(`- ${ev.year}.${pad2(ev.month)} ${ev.title}`)
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `人间月历-${group.title}-${group.start}-${group.end}-报告.txt`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 5000)
    setDownloaded(true)
  }

  return (
    <div className="ending ending-report-page">
      <div className="ending-glow" aria-hidden="true" />
      <div className="ending-report-inner">
        <header className="ending-report-head">
          <p className="ending-kicker">
            <span className="eyebrow-rule" aria-hidden="true" />
            放映终了 · {group.title} {group.start}—{group.end}
          </p>
          <h1 className="ending-title">
            这一卷，
            <br />
            <em>放完了。</em>
          </h1>
          <p className="ending-lede">
            本卷 240 个月翻过，你在 <b>{likedCount}</b> 个瞬间停驻，盖下了珍藏印。
          </p>
          <div className="ending-actions">
            <button type="button" className="download-btn" onClick={handleDownloadText}>
              <DownloadIcon size={19} />
              <span>{downloaded ? '再次下载文字报告' : '下载文字报告'}</span>
              <small>TXT · 含维度与词云</small>
            </button>
            <div className="ending-subactions">
              {nextGroup && onNextVolume && (
                <button type="button" className="ghost-btn ghost-btn-next" onClick={onNextVolume}>
                  <NextIcon size={16} /> 下一卷 · {nextGroup.title} {nextGroup.start}—{nextGroup.end}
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
        </header>

        <LikesReport
          events={group.events}
          likedIds={likedIds}
          scopeLabel={`${group.title} ${group.start}—${group.end}`}
        />
      </div>
    </div>
  )
}
