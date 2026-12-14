#!/usr/bin/env node
/** Generate a human-readable editorial summary from a year JSON file. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const file = process.argv[2] || 'src/data/events/2026.json'
const data = JSON.parse(await readFile(file, 'utf8'))
const pad = (n) => String(n).padStart(2, '0')
const cp = (s) => Array.from(String(s)).length

let md = `# ${data.year} 年 · 每月一件大事\n\n`
md += `> 本文件由 \`${file}\` 自动生成，供试映与编辑审阅使用；网页数据以 JSON 为准。当前卷：${data.volume}（${data.edition}）。\n\n`
md += `每期以一件主事件作为画面与标题；同月其它值得记住的事件保留在“同月另记”，也会出现在网页暂停后的档案页中。主事件与同月事件的选择是编辑判断，不代表“唯一正确答案”。\n\n`
md += `| 月份 | 标题 | 评论 | 评论者 | 图片性质 |\n|---:|---|---|---|---|\n`
for (const ev of data.events) {
  md += `| ${ev.month} 月 | ${ev.title} | ${ev.quote}${ev.quoteSource === 'real' ? '' : '（时评拟写）'} | ${ev.commenter}（${ev.commenterRole}） | ${ev.image.kind === 'file' ? '资料图' : '现场图'} |\n`
}

md += `\n## 逐月记录\n`
for (const ev of data.events) {
  md += `\n### ${ev.month} 月 · ${ev.title}\n\n`
  md += `**评论**：“${ev.quote}” —— ${ev.commenter}（${ev.commenterRole}）${ev.quoteSource === 'real' ? '（人物原话）' : '（当代时评人拟写，署名为化名）'}\n\n`
  md += `${ev.summary}\n`
  if (ev.also) md += `\n**${ev.also.label}**：${ev.also.text}\n`
  md += `\n**影像**：${ev.image.credit}${ev.image.dateLabel && ev.image.dateLabel !== '资料图' ? ` · ${ev.image.dateLabel}` : ''} · ${ev.image.license}${ev.image.kind === 'file' ? ' · 资料图' : ''}｜[原始文件页](${ev.image.sourceUrl})\n`
  md += `\n> 档案正文：${cp(ev.summary) + cp(ev.also?.text ?? '')} 字（含标点）\n`
}

md += `\n---\n\n`
md += `## 编辑说明\n\n`
md += `- 档案正文综合新华社、央视新闻、光明日报、中国新闻网、澎湃新闻、证券时报、IT 之家等公开报道整理，仅作客观事实梳理；具体数据与措辞以权威原始发布为准。\n`
md += `- 评论共 ${data.events.length} 条：${data.events.filter((e) => e.quoteSource === 'real').length} 条为真实人物原话，${data.events.filter((e) => e.quoteSource !== 'real').length} 条由当代时评人拟写（署名为化名，并标注评论身份）；不再引用古代名人语录。\n`
md += `- 影像均来自 Wikimedia Commons 等公共档案，按各自授权保留作者与来源；标注“资料图”的并非事件当日画面。\n`
md += `- 网页交互、图片裁切与纪念卡见项目 README。\n`

await mkdir('docs', { recursive: true })
const out = `docs/${data.year}-事件汇总.md`
await writeFile(out, md)
console.log(`Wrote ${out}`)
