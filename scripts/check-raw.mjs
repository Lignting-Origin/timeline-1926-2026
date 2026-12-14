#!/usr/bin/env node
/** Validate raw editorial files before image compilation. Usage: node scripts/check-raw.mjs <files...> */
import { readFile } from 'node:fs/promises'
const files = process.argv.slice(2)
if (!files.length) { console.error('Usage: node scripts/check-raw.mjs .work/raw/1926.json [...]'); process.exit(1) }
const cp = (s) => Array.from(String(s ?? '')).length
let bad = 0
for (const file of files) {
  let data
  try { data = JSON.parse(await readFile(file, 'utf8')) } catch (e) { console.log(`✗ ${file}: JSON parse error: ${e.message}`); bad++; continue }
  const errs = []
  const push = (m) => errs.push(m)
  if (!Number.isInteger(data.year)) push('year missing')
  if (!data.intro || cp(data.intro) > 30) push('intro missing or >30 chars')
  const events = data.events || []
  if (events.length !== 12) push(`need 12 events, got ${events.length}`)
  const months = new Set()
  for (const ev of events) {
    const tag = `${data.year}-${String(ev.month).padStart(2, '0')}`
    if (!Number.isInteger(ev.month) || ev.month < 1 || ev.month > 12) { push(`${tag}: month invalid`); continue }
    if (months.has(ev.month)) push(`${tag}: duplicate month`); months.add(ev.month)
    if (!ev.title || cp(ev.title) > 10) push(`${tag}: title missing or >10 (${cp(ev.title)})`)
    if (!ev.quote || cp(ev.quote) > 20) push(`${tag}: quote missing or >20 (${cp(ev.quote)})`)
    if (!ev.commenter || !ev.commenterRole) push(`${tag}: commenter/commenterRole missing`)
    if (ev.quoteSource !== 'original' && ev.quoteSource !== 'real') push(`${tag}: quoteSource should be original/real`)
    const total = cp(ev.summary) + cp(ev.also?.text ?? '')
    if (!ev.summary || total < 360 || total > 445) push(`${tag}: dossier total ${total} (need 360-445)`)
    if (ev.also && !ev.also.text) push(`${tag}: empty also`)
    if (!ev.wikiTitle || cp(ev.wikiTitle) < 3) push(`${tag}: wikiTitle missing/too short`)
    if (!ev.imageQuery || cp(ev.imageQuery) < 6) push(`${tag}: imageQuery missing/too short`)
    if (!ev.imageAlt || cp(ev.imageAlt) < 4) push(`${tag}: imageAlt missing/too short`)
  }
  if (errs.length) { bad++; console.log(`✗ ${file} (${errs.length} issue${errs.length > 1 ? 's' : ''})`); for (const e of errs) console.log(`   - ${e}`) }
  else console.log(`✓ ${file}: 12 months ok (${events.map((e) => cp(e.summary) + cp(e.also?.text ?? '')).join('/')})`)
}
if (bad) { console.log(`\n${bad} file(s) failed.`); process.exitCode = 1 } else console.log('\nAll raw files valid.')
