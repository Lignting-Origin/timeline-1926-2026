#!/usr/bin/env node
/**
 * Compile raw editorial files into app-ready volumes using images found through
 * 360 Image search (domestically reachable). This is a fallback for environments
 * where Wikimedia Commons / Wikipedia are not reachable.
 *
 * Usage:
 *   node scripts/compile-cn-volume.mjs editorial/raw/1929.json [more.json ...] [--concurrency 3]
 *
 * Each resolved image records the source page it was found on. The licence is
 * intentionally surfaced as "来源页面版权（详见出处）" rather than pretending the
 * image is public domain / CC licensed; please verify the original page before
 * any public redistribution.
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const args = process.argv.slice(2)
let concurrency = 3
let relaxed = false
const files = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--concurrency') concurrency = Number(args[++i] || 3)
  else if (args[i] === '--relaxed') relaxed = true
  else files.push(args[i])
}
if (!files.length) {
  console.error('Usage: node scripts/compile-cn-volume.mjs editorial/raw/1929.json [...] [--concurrency 3]')
  process.exit(1)
}

let OVERRIDES = {}
try { OVERRIDES = JSON.parse(await readFile('.work/cn-image-overrides.json', 'utf8')) } catch { /* none */ }
const CACHE_DIR = '.work/cn-images-cache'
await mkdir(CACHE_DIR, { recursive: true })
await mkdir('.work/cn-failures', { recursive: true })
await mkdir('public/images', { recursive: true })
await mkdir('src/data/events', { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// One shared, spaced request queue: 360 Image search tolerates modest pacing.
let nextAt = 0
async function gate(ms = 400) {
  const now = Date.now()
  const wait = Math.max(0, nextAt - now)
  nextAt = Math.max(now, nextAt) + ms
  if (wait) await sleep(wait)
}

async function getJson(url, tries = 6, timeout = 20000) {
  let lastErr
  for (let i = 0; i < tries; i++) {
    try {
      await gate(500)
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json,text/plain,*/*', Referer: 'https://image.so.com/' },
        signal: AbortSignal.timeout(timeout),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const text = await res.text()
      try {
        return JSON.parse(text)
      } catch {
        throw new Error('non-JSON response: ' + text.slice(0, 80).replace(/\s+/g, ' '))
      }
    } catch (err) {
      lastErr = err
      if (i + 1 < tries) await sleep(2000 * (i + 1))
    }
  }
  throw lastErr
}

const BLOCK_HOST = /(?:taobao|tmall|alicdn|jd\.com|amazon\.|nipic|58pic|699pic|huitu|zcool|veer|dreamstime|shutterstock|gettyimages|alamy|icphoto|123rf|turbosquid|netbian|qianqian|cheetahfun|qiubiaoqing|huaban|duitang|csdn|pconline|mydrivers|baike\.so\.com|3ddayin|skjcsc|ach-wisdom|faiusr|rssmeet|yidianzixun|askpanda|kfzimg|kongfz|taocdn|360docs)/i
const BLOCK_TITLE = /(?:壁纸|表情包|素材|模板|海报|封面设计|插画|卡通|动漫|游戏|logo|Logo|LOGO|淘宝|天猫|京东|当当|现货|优惠|折扣|报价|购买|包邮|PSD|psd|高清下载|免费下载|简笔画|头像)/

function keyChunks(title) {
  const clean = String(title || '').replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '')
  const out = new Set()
  for (let n = 2; n <= 4; n++) {
    for (let i = 0; i + n <= clean.length; i++) out.add(clean.slice(i, i + n))
  }
  return [...out].slice(0, 80)
}

const GENERIC = /(?:出版|签署|签订|就任|成立|创建|宣告|宣布|举行|开幕|举办|开始|结束|爆发|发生|逝世|去世|当选|连任|上任|通过|生效|加入|退出|发起|启动|发表|上映|播出|发行|夺冠|获胜|胜选|大胜|访问|访华|会谈|条约|协定|会议|战争|革命|危机|事件|问题|计划|法|日|年)/g
function distinctive(title) {
  return String(title || '').replace(GENERIC, ' ').replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, ' ').split(/\s+/).filter((w) => w.length >= 2)
}
function distinctChunks(ev) {
  const out = new Set()
  for (const w of distinctive(ev.title)) {
    for (let n = 2; n <= Math.min(4, w.length); n++) for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n))
  }
  return [...out]
}
function distinctMatch(title, ev, isRelaxed = false) {
  const hay = String(title || '').toLowerCase()
  const chunks = distinctChunks(ev)
  if (isRelaxed) return chunks.some((w) => w.length >= 2 && hay.includes(w.toLowerCase()))
  const big = chunks.filter((w) => w.length >= 3)
  if (big.length) return big.some((w) => hay.includes(w.toLowerCase()))
  return chunks.some((w) => w.length >= 2 && hay.includes(w.toLowerCase()))
}
function yearsIn(text) {
  return [...String(text || '').matchAll(/(?:19|20)\d{2}/g)].map((m) => Number(m[0]))
}
function titleRelevance(title, ev, year) {
  year = year ?? ev.year
  const hay = String(title || '').toLowerCase()
  let s = 0
  if (hay.includes(String(year))) s += 6
  for (const w of distinctive(ev.title)) if (hay.includes(w.toLowerCase())) { s += 4; break }
  if (/(老照片|历史照片|珍贵|旧照|资料图|影像|纪实)/.test(title)) s += 2
  return s
}

function hostOf(url) {
  try { return new URL(url).hostname } catch { return '' }
}

function hostScore(host) {
  if (/(^|\.)(gov\.cn|news\.cn|xinhuanet\.com|people\.com\.cn|xinhuanet\.com\.cn|chinanews\.com\.cn|chinadaily\.com\.cn|cctv\.com|thepaper\.cn)$/.test(host)) return 5
  if (/(sina\.com\.cn|sohu\.com|163\.com|qq\.com|ifeng\.com|zhihu\.com|baidu\.com|baijiahao\.baidu\.com)$/.test(host)) return 3
  if (/(wikipedia\.org|wikimedia\.org)$/.test(host)) return 3
  return 1
}

function queriesFor(ev, year) {
  const out = [
    `${year}年 ${ev.title}`,
    `${year} ${ev.title} 历史照片`,
    `${ev.title} ${year}年 老照片`,
  ]
  if (ev.imageQuery) out.push(ev.imageQuery)
  if (ev.wikiTitle) out.push(`${ev.wikiTitle} ${year}`)
  if (relaxed) { out.push(`${ev.title} 老照片`); out.push(`${ev.title} 历史照片`); out.push(`${year} ${ev.wikiTitle || ''}`) }
  return [...new Set(out.filter(Boolean))].slice(0, relaxed ? 8 : 5)
}
function enTokens(ev) {
  const words = `${ev.wikiTitle || ''} ${ev.imageQuery || ''}`.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !/^(?:19|20)\d{2}$/.test(w))
  return [...new Set(words)].slice(0, 12)
}

function extFromMime(ct) {
  if (/jpeg|jpg/i.test(ct)) return 'jpg'
  if (/png/i.test(ct)) return 'png'
  if (/webp/i.test(ct)) return 'webp'
  if (/gif/i.test(ct)) return 'gif'
  return null
}

async function download(url, outBase, referer) {
  await gate(250)
  const variants = [
    { 'User-Agent': UA, Accept: 'image/*,*/*', ...(referer ? { Referer: referer } : {}) },
    { 'User-Agent': UA, Accept: 'image/*,*/*' },
  ]
  let res
  for (const headers of variants) {
    try {
      res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(30000) })
      if (res.ok) break
    } catch (e) { res = null }
  }
  if (!res) throw new Error('download request failed')
  const ct = res.headers.get('content-type') || ''
  let ext = extFromMime(ct)
  if (!res.ok) throw new Error(`HTTP ${res.status} ${ct}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (!ext) {
    if (buf[0] === 0xff && buf[1] === 0xd8) ext = 'jpg'
    else if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) ext = 'png'
    else if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') ext = 'webp'
    else if (buf.slice(0, 3).toString() === 'GIF') ext = 'gif'
    else throw new Error(`not an image (${ct}, ${buf.length} bytes)`)
  }
  if (buf.length < 10500) throw new Error(`image too small (${buf.length})`)
  const out = `${outBase}.${ext}`
  await writeFile(out, buf)
  return { out, ext, bytes: buf.length }
}

function pickCandidates(list, ev, year, isRelaxed = false) {
  const seen = new Set()
  const scored = []
  for (const x of list || []) {
    let img = String(x.img || x.https || x.http || '').trim()
    if (!img) continue
    if (img.startsWith('//')) img = 'https:' + img
    if (!/^https?:\/\//.test(img)) continue
    let page = String(x.link || x.durl || '').trim()
    if (!page) continue
    if (seen.has(img)) continue
    seen.add(img)
    const host = hostOf(page)
    const imgHost = hostOf(img)
    if (BLOCK_HOST.test(host) || BLOCK_HOST.test(imgHost)) continue
    const title = `${x.title || ''} ${x.litetitle || ''}`
    if (BLOCK_TITLE.test(title)) continue
    if (/\.(svg|gif)(\?|$)/i.test(img)) continue
    const w = Number(x.width) || 0
    const h = Number(x.height) || 0
    if (w < 320 || h < 240 || Math.max(w, h) < 500) continue
    // Reject images whose title clearly refers to a different year.
    const ys = yearsIn(title)
    if (ys.length && !ys.includes(year)) continue
    const rel = titleRelevance(title, ev, year)
    const distinctHit = distinctMatch(title, ev, isRelaxed)
    const englishHit = enTokens(ev).some((w) => title.toLowerCase().includes(w))
    if (!distinctHit && !englishHit) continue
    const histWord = /(老照片|历史照片|历史影像|珍贵|旧照|资料图|档案|纪实|年前)/.test(title)
    if (!isRelaxed && !ys.includes(year) && !histWord) continue
    let score = hostScore(host) + rel * 3
    if (ys.includes(year)) score += 6
    if (distinctHit) score += 4
    if (englishHit) score += 3
    if (Math.min(w, h) >= 480) score += 2
    if (Math.max(w, h) >= 800) score += 1
    scored.push({ score, img, page, host, title, w, h, site: x.site || host })
  }
  scored.sort((a, b) => b.score - a.score)
  return scored
}

async function resolveEvent(ev, year) {
  const mm = String(ev.month).padStart(2, '0')
  const id = `${year}-${mm}`
  const cachePath = join(CACHE_DIR, `${id}.json`)
  if (existsSync(cachePath)) {
    const cached = JSON.parse(await readFile(cachePath, 'utf8'))
    if (cached.image && existsSync(join('public', cached.image.src))) return cached.image
  }
  const ov = OVERRIDES[id]
  const extraQueries = []
  if (ov && typeof ov === 'object' && ov.img) {
    try {
      const base = join('public', 'images', String(year), `${mm}`)
      await mkdir(join('public', 'images', String(year)), { recursive: true })
      const { ext } = await download(ov.img, base, ov.page)
      const image = {
        src: `images/${year}/${mm}.${ext}`,
        alt: ov.alt || ev.imageAlt,
        credit: ov.site || hostOf(ov.page) || '网络来源',
        dateLabel: '资料图',
        kind: 'file',
        license: '来源页面版权（详见出处）',
        licenseUrl: ov.page,
        sourceUrl: ov.page,
        posterFocus: '50% 50%',
      }
      await writeFile(cachePath, JSON.stringify({ query: 'override', image, found: { title: ov.title || '', site: ov.site || '', page: ov.page, img: ov.img } }, null, 2))
      return image
    } catch (err) {
      console.log(`    ! override failed for ${id}: ${err.message}`)
    }
  } else if (ov && typeof ov === 'object' && ov.query) {
    extraQueries.push(ov.query)
  } else if (typeof ov === 'string') {
    extraQueries.push(ov)
  }
  for (const q of [...extraQueries, ...queriesFor(ev, year)]) {
    const api = new URL('https://image.so.com/j')
    api.search = new URLSearchParams({ q, src: 'srp', sn: '0', pn: '40' })
    let data
    try {
      data = await getJson(api)
    } catch (err) {
      console.log(`    ! search failed for "${q}": ${err.message}`)
      continue
    }
    const candidates = pickCandidates(data.list, ev, year, relaxed).slice(0, 14)
    for (const c of candidates) {
      const base = join('public', 'images', String(year), `${mm}`)
      await mkdir(join('public', 'images', String(year)), { recursive: true })
      try {
        const { ext } = await download(c.img, base, c.page)
        const image = {
          src: `images/${year}/${mm}.${ext}`,
          alt: ev.imageAlt,
          credit: c.site || c.host || '网络来源',
          dateLabel: '资料图',
          kind: 'file',
          license: '来源页面版权（详见出处）',
          licenseUrl: c.page,
          sourceUrl: c.page,
          posterFocus: c.h > c.w * 1.12 ? '50% 22%' : '50% 50%',
        }
        await writeFile(cachePath, JSON.stringify({ query: q, image, found: { ...c, bytes: undefined } }, null, 2))
        return image
      } catch (err) {
        console.log(`      · candidate failed: ${c.img.slice(0, 70)} — ${err.message}`)
      }
    }
    await sleep(300)
  }
  return null
}

async function compileFile(file) {
  const raw = JSON.parse(await readFile(file, 'utf8'))
  const year = raw.year
  const events = [...raw.events].sort((a, b) => a.month - b.month)
  const images = new Array(events.length)
  let cursor = 0
  let failed = 0
  const workers = Array.from({ length: Math.min(concurrency, events.length) }, async () => {
    while (true) {
      const i = cursor++
      if (i >= events.length) return
      const ev = events[i]
      const id = `${year}-${String(ev.month).padStart(2, '0')}`
      try {
        images[i] = await resolveEvent(ev, year)
        if (!images[i]) throw new Error('no usable image found')
        console.log(`  ✓ ${id} ${ev.title} ← ${images[i].credit} [${images[i].license}]`)
      } catch (err) {
        failed += 1
        console.log(`  ✗ ${id} ${ev.title}: ${err.message}`)
        images[i] = null
      }
    }
  })
  await Promise.all(workers)
  if (failed) {
    const failures = events.filter((_, i) => !images[i]).map((e) => ({ id: `${year}-${String(e.month).padStart(2, '0')}`, title: e.title }))
    await writeFile(join('.work/cn-failures', `${year}.json`), JSON.stringify(failures, null, 2))
    console.log(`\n${year}: ${failed} image(s) failed; see .work/cn-failures/${year}.json`)
    return false
  }
  const out = {
    year,
    volume: raw.volume || '百年卷',
    edition: raw.edition || `${year} 年卷`,
    intro: raw.intro,
    events: events.map((ev, i) => ({
      id: `${year}-${String(ev.month).padStart(2, '0')}`,
      year,
      month: ev.month,
      title: ev.title,
      quote: ev.quote,
      commenter: ev.commenter,
      commenterRole: ev.commenterRole,
      quoteSource: ev.quoteSource || 'original',
      summary: ev.summary,
      ...(ev.also ? { also: ev.also } : {}),
      image: images[i],
    })),
  }
  await writeFile(join('src/data/events', `${year}.json`), JSON.stringify(out, null, 2) + '\n')
  console.log(`\n${year}: wrote src/data/events/${year}.json (${events.length} events)`)
  return true
}

let allOk = true
for (const file of files) {
  console.log(`\n=== ${file} ===`)
  const raw = JSON.parse(await readFile(file, 'utf8'))
  if (existsSync(join('src/data/events', `${raw.year}.json`))) {
    console.log(`${raw.year}: already compiled, skipping`)
    continue
  }
  const ok = await compileFile(file)
  if (!ok) allOk = false
}
if (!allOk) process.exitCode = 1
console.log('\nDone.')
