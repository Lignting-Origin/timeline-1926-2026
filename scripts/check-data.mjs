#!/usr/bin/env node
/** Validate editorial + structural rules for every year file in src/data/events. */
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

const dir = 'src/data/events'
const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort()
let failed = false
const cp = (s) => Array.from(String(s)).length
const assert = (cond, msg) => { if (!cond) { failed = true; console.log(`  ✗ ${msg}`) } }

for (const file of files) {
  const data = JSON.parse(await readFile(join(dir, file), 'utf8'))
  console.log(`\n== ${file} · ${data.events.length} events ==`)
  const months = new Set()
  for (const ev of data.events) {
    const total = cp(ev.summary) + cp(ev.also?.text ?? '')
    const kind = ev.image.kind === 'file' ? '资料图' : '现场图'
    console.log(`${String(ev.month).padStart(2, '0')}月 | 标题 ${cp(ev.title)}字 | 评论 ${cp(ev.quote)}字 | 正文 ${cp(ev.summary)} + 另记 ${cp(ev.also?.text ?? '')} = ${total}字 | ${kind} | ${ev.title}`)
    assert(ev.month >= 1 && ev.month <= 12, `${ev.id}: month out of range`)
    assert(!months.has(ev.month), `${ev.id}: duplicate month`); months.add(ev.month)
    assert(ev.id === `${ev.year}-${String(ev.month).padStart(2, '0')}`, `${ev.id}: id format`)
    assert(cp(ev.title) <= 10, `${ev.id}: 标题超过 10 字（${cp(ev.title)}）`)
    assert(cp(ev.quote) <= 20, `${ev.id}: 评论超过 20 字（${cp(ev.quote)}）`)
    assert(total >= 360 && total <= 445, `${ev.id}: 档案正文应在 360–445 字（当前 ${total}）`)
    assert(ev.summary && ev.commenter && ev.commenterRole && ev.image?.src && ev.image?.alt && ev.image?.credit && ev.image?.license && ev.image?.sourceUrl, `${ev.id}: 缺少必填字段`)
    assert(ev.quoteSource === 'real' || ev.quoteSource === 'original', `${ev.id}: quoteSource invalid`)
    try {
      const st = await stat(join('public', ev.image.src))
      assert(st.size > 10_000, `${ev.id}: 图片文件过小 (${st.size} bytes)`)
    } catch {
      assert(false, `${ev.id}: 找不到图片 public/${ev.image.src}`)
    }
  }
  // every image source file is referenced exactly once
}
if (failed) { console.log('\n数据校验未通过。'); process.exitCode = 1 } else { console.log('\n数据校验通过。') }
