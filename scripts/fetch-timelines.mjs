#!/usr/bin/env node
/**
 * Research helper: fetch English & Chinese Wikipedia year pages and extract
 * the monthly "Events / 大事记" sections into .work/timelines/.
 * These files are working notes for editors, not shipped on the site.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const UA = 'Timeline1926Builder/1.0 (local history exhibition prototype; contact: dev@example.com)'
const OUT = '.work/timelines'
const from = Number(process.argv[2] || 1926)
const to = Number(process.argv[3] || 2025)
await mkdir(OUT, { recursive: true })

async function getJson(url, tries = 4) {
  let lastErr
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 600 * (i + 1)))
    }
  }
  throw lastErr
}

const ENTITIES = {
  '&ndash;': '–', '&mdash;': '—', '&nbsp;': ' ', '&amp;': '&', '&quot;': '"', '&#39;': "'",
  '&lt;': '<', '&gt;': '>', '&minus;': '−', '&times;': '×', '&ndash': '–', '&mdash': '—',
}

function cleanWikitext(s) {
  let out = s
  // remove references and templates (nested-ish, repeat a few times)
  for (let i = 0; i < 5; i++) {
    out = out.replace(/<ref[^>]*\/>/gi, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    out = out.replace(/\{\{[^{}]*\}\}/g, '')
  }
  out = out.replace(/<ref[^>]*\/>/gi, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
  out = out.replace(/<!--[\s\S]*?-->/g, '')
  // files / images -> drop
  out = out.replace(/\[\[(?:File|Image|檔案|文件):[^\]]*\]\]/gi, '')
  // links: keep label
  out = out.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1')
  // external links: keep label
  out = out.replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g, '$2').replace(/\[(https?:\/\/[^\s\]]+)\]/g, '')
  // bold/italic
  out = out.replace(/'''?/g, '')
  // html tags
  out = out.replace(/<[^>]+>/g, '')
  for (const [k, v] of Object.entries(ENTITIES)) out = out.split(k).join(v)
  // collapse spaces but keep line structure
  out = out.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').replace(/^ +| +$/g, '')).join('\n')
  out = out.replace(/\n{3,}/g, '\n\n')
  return out.trim()
}

function section(wikitext, startRe, endRe) {
  const lines = wikitext.split('\n')
  let start = -1
  let end = lines.length
  for (let i = 0; i < lines.length; i++) {
    if (start === -1 && startRe.test(lines[i])) { start = i + 1; continue }
    if (start !== -1 && endRe.test(lines[i])) { end = i; break }
  }
  if (start === -1) return ''
  return lines.slice(start, end).join('\n')
}

function stripMonthsHeadings(text, zh = false) {
  return text.replace(/^===?\s*(January|February|March|April|May|June|July|August|September|October|November|December)\s*===?\s*$/gm, (m, name) => `\n【${name}】\n`)
    .replace(/^===?\s*\[?\[?(\d{1,2})月\]?\]?\s*===?\s*$/gm, (m) => `\n【${m.replace(/[=【】\s]/g, '')}】\n`)
    .replace(/^===?\s*([^=\n]{1,12})\s*===?\s*$/gm, '\n【$1】\n')
}

for (let year = from; year <= to; year++) {
  // English
  try {
    const url = new URL('https://en.wikipedia.org/w/api.php')
    url.search = new URLSearchParams({ action: 'parse', page: String(year), prop: 'wikitext', format: 'json', formatversion: '2', redirects: '1' })
    const data = await getJson(url)
    const wikitext = data.parse?.wikitext ?? ''
    const ev = section(wikitext, /^==\s*Events\s*==\s*$/i, /^==\s*(Births|Deaths|Nobel|References|See also|External links)\b/i)
    const txt = stripMonthsHeadings(cleanWikitext(ev))
    await writeFile(join(OUT, `en-${year}.txt`), `${year} — English Wikipedia year page (Events section, cleaned)\nSource: https://en.wikipedia.org/wiki/${year}\n\n${txt}\n`)
    console.log(`en ${year}: ${txt.length} chars`)
  } catch (err) { console.log(`en ${year}: ERR ${err.message}`) }
  await new Promise((r) => setTimeout(r, 180))

  // Chinese
  try {
    const url = new URL('https://zh.wikipedia.org/w/api.php')
    url.search = new URLSearchParams({ action: 'parse', page: `${year}年`, prop: 'wikitext', format: 'json', formatversion: '2', redirects: '1' })
    const data = await getJson(url)
    const wikitext = data.parse?.wikitext ?? ''
    const ev = section(wikitext, /^==+\s*(大事记|大事記|事件|大事年表)\s*==+\s*$/i, /^==+\s*(出生|逝世|去世|诺贝尔奖|諾貝爾獎|參考|参考|注释|註釋|参考文献|參考文獻)\b/i)
    const txt = stripMonthsHeadings(cleanWikitext(ev), true)
    await writeFile(join(OUT, `zh-${year}.txt`), `${year} — 中文维基百科年份页（大事记，已清洗）\n来源：https://zh.wikipedia.org/wiki/${encodeURIComponent(`${year}年`)}\n\n${txt}\n`)
    console.log(`zh ${year}: ${txt.length} chars`)
  } catch (err) { console.log(`zh ${year}: ERR ${err.message}`) }
  await new Promise((r) => setTimeout(r, 180))
}
console.log('done')
