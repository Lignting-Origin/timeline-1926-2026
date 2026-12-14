import { useEffect, useRef } from 'react'
import type { VolumeGroup } from '../data/volumes'
import { CloseIcon } from './Icons'

interface SourcesDialogProps {
  open: boolean
  onClose: () => void
  group: VolumeGroup
  totalLikedCount: number
  onClearLikes: () => void
}

export function SourcesDialog({ open, onClose, group, totalLikedCount, onClearLikes }: SourcesDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  const events = group.events
  const realQuotes = events.filter((e) => e.quoteSource === 'real').length
  const editorialQuotes = events.length - realQuotes

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <div
        className="dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sources-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="dialog-head">
          <div>
            <p className="dialog-kicker">档案与说明 · {group.title} {group.start}—{group.end}</p>
            <h2 id="sources-title">影像与资料来源</h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="关闭资料来源" ref={closeRef}>
            <CloseIcon size={20} />
          </button>
        </header>

        <div className="dialog-body">
          <section>
            <h3>关于《人间月历》百年五卷</h3>
            <p>
              《人间月历》收录 1927—2026 年每个月最值得被记住的一件事：每 20 年一卷，共 5 卷、100 个年份、1200 个月。每个月以一件主事件作为画面与标题，同月其它重要事件记入“同月另记”，完整保留在暂停后的档案页中。当前打开的是{group.title}（{group.start}—{group.end}），共 {events.length} 个月、{events.length} 个瞬间。
            </p>
            <p>
              事件始末综合公开史料与权威媒体报道整理，仅作客观历史信息梳理，不代替权威发布或史学著述；人数、日期与引语以可核实的公开史料为准，有争议之处保留限定语。
            </p>
          </section>

          <section>
            <h3>文字与评论</h3>
            {realQuotes === 0 ? (
              <p>
                本卷 {editorialQuotes} 条评论均由当代时评人拟写，署名为化名，并标注其评论身份（如“国际时事评论员”）。我们不再引用古代名人语录，而是让评论回到事件发生的当下，以中国视角与人民史观，看见大事件中的普通人。
              </p>
            ) : (
              <p>
                全卷 {events.length} 条评论中，{realQuotes} 条为真实人物原话（已在评论者处署名），{editorialQuotes} 条为当代时评人拟写（署名为化名并标注身份）。评论力求以中国视角与人民史观，看见大事件中的普通人。
              </p>
            )}
          </section>

          <section>
            <h3>影像来源与授权</h3>
            <p className="dialog-note">
              最早的 9 卷图片来自 NASA、白宫、Wikimedia Commons 等公共档案；其后补齐的年份，图片来自国内可访问的 360 图片检索与百度百科词条主图，统一标注“资料图”，并保留来源页链接。标注为“资料图”的照片不一定拍摄于事件当日，仅作相关历史影像使用。授权情况以来源页为准，未逐张核实，公开分发前请复核。
            </p>
            <ol className="credit-list">
              {events.map((ev) => (
                <li key={ev.id}>
                  <div className="credit-head">
                    <span className="credit-month">{ev.year}.{String(ev.month).padStart(2, '0')} · {ev.title}</span>
                    {ev.image.kind === 'file' && <span className="credit-tag">资料图</span>}
                  </div>
                  <p className="credit-line">
                    摄影 / 来源：{ev.image.credit}{ev.image.dateLabel && ev.image.dateLabel !== '资料图' ? ` · ${ev.image.dateLabel}` : ''}
                  </p>
                  <p className="credit-line">
                    授权：
                    <a href={ev.image.licenseUrl} target="_blank" rel="noreferrer noopener">{ev.image.license}</a>
                    <span className="credit-dot">·</span>
                    <a href={ev.image.sourceUrl} target="_blank" rel="noreferrer noopener">查看来源页</a>
                  </p>
                  <p className="credit-desc">{ev.image.alt}</p>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h3>本机数据</h3>
            <p>
              点赞（“珍藏印”）状态只保存在当前浏览器的 localStorage 中，不联网、不上传、不需要登录；清除浏览器数据或更换设备后将不再保留。你也可以在下方手动清空。
            </p>
            {totalLikedCount > 0 && (
              <button type="button" className="dialog-danger" onClick={onClearLikes}>
                清空本机珍藏记录（{totalLikedCount} 枚印章）
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
