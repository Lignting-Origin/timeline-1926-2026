#!/usr/bin/env node
/**
 * Compile raw editorial files (.work/raw/<year>.json) into app-ready volumes
 * (src/data/events/<year>.json), resolving one real, freely-licensed historical
 * image per event from Wikipedia/Wikimedia Commons.
 *
 * Usage:
 *   node scripts/compile-volume.mjs .work/raw/1926.json .work/raw/1927.json [--concurrency 3]
 *
 * Image resolution order:
 *   1. .work/image-overrides.json entry for the event id (a File:... title or a search query)
 *   2. exact English Wikipedia article `wikiTitle` → its lead image, then images used in that article
 *   3. Wikipedia search + Commons search fallbacks (`imageQuery`, `imageQueryAlt`, shortened queries)
 *
 * Resolved images are cached in .work/images-cache/ so reruns are cheap and resumable.
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const UA = 'Timeline1926Builder/1.0 (local history exhibition prototype; contact: dev@example.com)'
const args = process.argv.slice(2)
let concurrency = 3
const files = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--concurrency') concurrency = Number(args[++i] || 3)
  else files.push(args[i])
}
if (!files.length) {
  console.error('Usage: node scripts/compile-volume.mjs .work/raw/1926.json [...]')
  process.exit(1)
}

const CACHE_DIR = '.work/images-cache'
await mkdir(CACHE_DIR, { recursive: true })
await mkdir('public/images', { recursive: true })
await mkdir('src/data/events', { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const strip = (html = '') => String(html)
  .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim()

// Wikimedia throttles bursts of API calls (HTTP 429 or a plain-text notice
// with status 200), so every request goes through one shared, spaced queue and
// retries with a long, growing back-off when throttled.
let nextRequestAt = 0
async function gate(ms = 450) {
  const now = Date.now()
  const wait = Math.max(0, nextRequestAt - now)
  nextRequestAt = Math.max(now, nextRequestAt) + ms
  if (wait) await sleep(wait)
}

async function getJson(url, tries = 7, timeout = 30000) {
  let lastErr
  for (let i = 0; i < tries; i++) {
    try {
      await gate(500)
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(timeout) })
      const text = await res.text()
      let data
      try {
        data = JSON.parse(text)
      } catch {
        throw new Error(`not JSON (HTTP ${res.status}): ${text.slice(0, 80)}`)
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return data
    } catch (err) {
      lastErr = err
      const throttled = /429|too many requests|rate/i.test(err.message)
      const wait = throttled ? 15000 * (i + 1) : 1200 * (i + 1)
      if (i + 1 < tries) await sleep(wait)
    }
  }
  throw lastErr
}

function licenseUrlFor(license) {
  const l = String(license || '')
  if (/CC0/i.test(l)) return 'https://creativecommons.org/publicdomain/zero/1.0/'
  const ver = (l.match(/\b(\d\.\d)\b/) || [])[1] || '4.0'
  if (/BY-SA/i.test(l)) return `https://creativecommons.org/licenses/by-sa/${ver}/`
  if (/BY/i.test(l)) return `https://creativecommons.org/licenses/by/${ver}/`
  if (/public domain|PD-|PD\b/i.test(l)) return 'https://creativecommons.org/publicdomain/mark/1.0/'
  return 'https://commons.wikimedia.org/wiki/Commons:Licensing'
}

function cleanCredit(raw) {
  let s = String(raw ?? '')
    .replace(/\bUnknown(?:\s+(?:author|photographer|Unknown|artist))?\b/gi, '佚名')
    .replace(/\b佚名\s*\/\s*佚名\b/g, '佚名')
    .replace(/(佚名)(\s*\/?\s*\1)+/g, '$1')
    .replace(/\s+([.,;])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
  if (!s) s = 'Wikimedia Commons'
  return s.length > 80 ? s.slice(0, 77) + '…' : s
}

/** Pull the first plausible capture/creation year out of an extmetadata date string. */
function dateYearOf(raw) {
  const m = String(raw ?? '').match(/\b(1[5-9]\d{2}|20\d{2})\b/)
  return m ? Number(m[1]) : null
}

const BAD_TITLE = /(?:^|[_\s(])(maps?|locator|flags?|logos?|coat[_ ]of[_ ]arms|seals?|diagrams?|charts?|graphs?|icons?|stamps?|coins?|banknotes?|medallions?|plaques?|memorials?|monuments?|graves?|tombs?|signatures?|index(?:es)?|plots?|results?|opinion[_ ]polling)(?:[_\s).-]|$)|\.(svg|pdf|webm|ogv)$/i

function isGoodFile(title) {
  return /\.(jpe?g|png|webp|tiff?)$/i.test(title) && !BAD_TITLE.test(title) && !/(commons-logo|wiki|icon|edit|symbol|question_book|ambox|folder|padlock|portal|disambig|sound|audio|video)/i.test(title)
}

function acceptableImage(ii) {
  if (!ii) return false
  if (!/^image\/(jpeg|png|webp|tiff?)$/i.test(ii.mime || '')) return false
  const w = ii.width || 0
  const h = ii.height || 0
  // Old newspaper/archive scans are often only ~500px wide; accept them rather
  // than silently falling through to an unrelated modern photo.
  return (w >= 320 && h >= 240 && Math.max(w, h) >= 500)
}

/** Page images may be a few decades away from the event (e.g. a leader's portrait). */
function eraOk(item, year, tolerance) {
  if (!item.dateYear) return true
  return Math.abs(item.dateYear - year) <= tolerance
}

/** Search-result relevance guard for queries without an exact wikiTitle. */
const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'and', 'during', 'with', 'by', 'for', 'from', 'after', 'before', 'photo', 'photograph', 'file', 'signing', 'ceremony', 'scene', 'crowd', 'rescue', 'news', 'about', 'into', 'over', 'aftermath'])
function keyTokens(query) {
  return query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w) && !/^(1[5-9]\d{2}|20\d{2})$/.test(w) && !/^\d+s$/.test(w))
}
function matchesTokens(query, text) {
  const tokens = keyTokens(query)
  if (!tokens.length) return true
  const t = text.toLowerCase()
  return tokens.some((w) => {
    const stem = w.length > 6 ? w.replace(/(ing|tion|ment|ies|ed|es|s)$/i, '') : w
    return t.includes(w) || (stem.length >= 4 && t.includes(stem.slice(0, Math.max(4, stem.length - 1))))
  })
}

async function commonsImageInfo(fileTitle, width = 1000) {
  const api = new URL('https://commons.wikimedia.org/w/api.php')
  api.search = new URLSearchParams({
    action: 'query', format: 'json', redirects: '1', titles: fileTitle.startsWith('File:') ? fileTitle : `File:${fileTitle}`,
    prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: String(width),
  })
  const data = await getJson(api)
  const page = Object.values(data.query?.pages ?? {})[0]
  if (!page || page.missing !== undefined || !page.imageinfo?.[0]) return null
  return { page, ii: page.imageinfo[0] }
}

function infoFromCommons(pageTitle, page, ii) {
  const m = ii.extmetadata ?? {}
  const artistRaw = strip(m.Artist?.value ?? '') || strip(m.Credit?.value ?? '') || 'Wikimedia Commons'
  const dateRaw = strip(m.DateTimeOriginal?.value ?? m.DateTime?.value ?? '')
  return {
    fileTitle: pageTitle,
    license: strip(m.LicenseShortName?.value ?? '') || 'Wikimedia Commons',
    credit: cleanCredit(artistRaw),
    sourceUrl: ii.descriptionurl,
    date: dateRaw,
    dateYear: dateYearOf(dateRaw),
    width: ii.width,
    height: ii.height,
    mime: ii.mime,
    originalUrl: ii.url,
    thumbUrl: ii.thumburl,
  }
}

async function metaIfUsable(fileTitle, width = 1000, trusted = false) {
  // An explicit, human-chosen override only needs to be a real, usable image;
  // it is allowed to be a portrait, a memorial building, or a TIFF scan.
  if (!trusted && !isGoodFile(fileTitle)) return null
  const info = await commonsImageInfo(fileTitle, width)
  if (!info || !acceptableImage(info.ii)) return null
  return infoFromCommons(fileTitle, info.page, info.ii)
}

function imageScore(item, context) {
  const hay = `${item.fileTitle} ${item.credit}`.toLowerCase()
  let score = 0
  for (const token of keyTokens(context)) {
    if (hay.includes(token)) score += token.length >= 6 ? 2 : 1
  }
  return score
}

/**
 * Exact article: first the lead image (if it looks like a real photograph and
 * is not wildly out of period), then the images actually used in that article,
 * ranked by how well their file name matches the event/person. This prevents
 * an incidental image (e.g. "The Blue Marble" on the Uruguay Round article)
 * from winning over the article's real subject photo.
 */
async function resolveExactWikiTitle(title, context, year, width = 1000) {
  const api = new URL('https://en.wikipedia.org/w/api.php')
  api.search = new URLSearchParams({
    action: 'query', format: 'json', redirects: '1', titles: title,
    prop: 'pageimages|images', piprop: 'name', imlimit: '60',
  })
  const data = await getJson(api)
  const page = Object.values(data.query?.pages ?? {})[0]
  if (!page || page.missing !== undefined) return null
  if (page.pageimage) {
    const meta = await metaIfUsable(`File:${page.pageimage}`, width)
    if (meta && eraOk(meta, year, 30)) return { ...meta, via: `wiki-lead:${page.title}` }
  }
  const images = (page.images ?? []).map((i) => i.title).filter(isGoodFile)
  // Rank article images by file-name overlap with the event context first and
  // only fetch metadata for the best few: probing every image on an article
  // multiplies API calls (and rate limits) for little gain.
  const tokens = keyTokens(context)
  const titleScore = (t) => {
    const hay = t.toLowerCase()
    let s = 0
    for (const w of tokens) if (hay.includes(w)) s += w.length >= 6 ? 2 : 1
    return s
  }
  const ranked = images.map((t) => ({ t, s: titleScore(t) })).sort((a, b) => b.s - a.s)
  const shortlist = ranked.filter((r) => r.s > 0).slice(0, 8).map((r) => r.t)
  const probe = shortlist.length ? shortlist : images.slice(0, 4)
  const candidates = []
  for (const fileTitle of probe) {
    const meta = await metaIfUsable(fileTitle, width)
    if (!meta || !eraOk(meta, year, 12)) continue
    candidates.push({ meta, score: imageScore(meta, context) })
  }
  candidates.sort((a, b) => b.score - a.score)
  const best = candidates.find((c) => c.score > 0) ?? null
  if (best) return { ...best.meta, via: `wiki-article:${page.title}` }
  return null
}

async function resolveFromWikipedia(query, year, width = 1000) {
  const api = new URL('https://en.wikipedia.org/w/api.php')
  api.search = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: query, gsrlimit: '4',
    prop: 'pageimages|info', piprop: 'name|thumbnail|original', pithumbsize: '1000', pilimit: '4',
  })
  const data = await getJson(api)
  const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
  for (const p of pages) {
    if (!p.pageimage) continue
    if (!matchesTokens(query, p.title + ' ' + p.pageimage)) continue
    const meta = await metaIfUsable(`File:${p.pageimage}`, width)
    if (meta && eraOk(meta, year, 10)) return { ...meta, via: `wikipedia:${p.title}` }
  }
  return null
}

async function resolveFromCommonsSearch(query, year, width = 1000) {
  const api = new URL('https://commons.wikimedia.org/w/api.php')
  api.search = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '12',
    gsrsearch: `${query} filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: String(width),
  })
  const data = await getJson(api)
  const pages = Object.values(data.query?.pages ?? {})
  for (const p of pages) {
    const ii = p.imageinfo?.[0]
    if (!ii || !acceptableImage(ii)) continue
    if (!isGoodFile(p.title)) continue
    if (!matchesTokens(query, p.title + ' ' + strip(ii.extmetadata?.ImageDescription?.value ?? ''))) continue
    const meta = infoFromCommons(p.title, p, ii)
    if (!eraOk(meta, year, 10)) continue
    return { ...meta, via: 'commons-search' }
  }
  return null
}

async function downloadVia(url, outPath) {
  await gate(350)
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(60000) })
  const ct = res.headers.get('content-type') || ''
  if (res.status === 429) throw new Error(`HTTP 429 ${ct}`)
  if (!res.ok || !ct.startsWith('image/')) throw new Error(`HTTP ${res.status} ${ct}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 5000) throw new Error(`image too small (${buf.length} bytes)`)
  await writeFile(outPath, buf)
  return buf.length
}

/**
 * Wikimedia's upload host aggressively rate-limits this environment, so fetch
 * the same files through the Commons thumbnail endpoint (thumb.php), which
 * serves the rendered thumbnail directly and honours the descriptive UA.
 */
async function downloadImage(found, outPath) {
  const filename = String(found.fileTitle || '').replace(/^File:/i, '')
  if (!filename) throw new Error('missing file title for download')
  const thumb = new URL('https://commons.wikimedia.org/w/thumb.php')
  thumb.search = new URLSearchParams({ f: filename, w: '1100' })
  const redirect = new URL('https://commons.wikimedia.org/wiki/Special:Redirect/file/' + encodeURIComponent(filename))
  redirect.searchParams.set('width', '1100')
  const clean = String(found.originalUrl || '').split('?')[0]
  const candidates = [
    // API-provided thumbnail lives on thumb.wikimedia.org and also works for TIFFs.
    ...(found.thumbUrl ? [found.thumbUrl] : []),
    thumb.toString(),
    redirect.toString(),
    `https://wsrv.nl/?url=${encodeURIComponent(clean)}&w=1100&output=jpg&q=86&n=-1`,
  ]
  let lastErr
  for (let attempt = 0; attempt < 4; attempt++) {
    for (const url of candidates) {
      try {
        return await downloadVia(url, outPath)
      } catch (err) {
        lastErr = err
        const throttled = /429/.test(err.message)
        if (throttled) {
          await sleep(15000 * (attempt + 1))
          break
        }
        await sleep(800 + attempt * 600)
      }
    }
  }
  throw lastErr ?? new Error('download failed')
}

function fallbackQueries(query) {
  const out = []
  const words = query.split(/\s+/).filter(Boolean)
  const noYear = words.filter((w) => !/^(1[6-9]\d{2}|20\d{2}|1[6-9]\d0s|20\d0s)$/.test(w))
  const noStop = noYear.filter((w) => !STOP.has(w.toLowerCase()))
  const add = (arr) => { const s = arr.join(' ').trim(); if (s.split(/\s+/).length >= 2 && !out.includes(s) && s !== query) out.push(s) }
  for (let cut = 1; cut <= Math.min(3, words.length - 2); cut++) add(words.slice(0, words.length - cut))
  add(noYear)
  add(noStop)
  add(noStop.slice(0, 4))
  add(noStop.slice(0, 3))
  return out.slice(0, 5)
}

async function resolveEvent(ev, year) {
  const id = `${year}-${String(ev.month).padStart(2, '0')}`
  const cachePath = join(CACHE_DIR, `${id}.json`)
  const imgPath = join('public', 'images', String(year), `${String(ev.month).padStart(2, '0')}.jpg`)
  let override = null
  try {
    const overrides = JSON.parse(await readFile('.work/image-overrides.json', 'utf8'))
    override = overrides[id] || null
  } catch { /* no overrides yet */ }
  const key = [ev.wikiTitle || '', ev.imageQuery || '', ev.imageQueryAlt || '', override || '', 'v4'].join(' | ')
  if (existsSync(cachePath) && existsSync(imgPath)) {
    const cached = JSON.parse(await readFile(cachePath, 'utf8'))
    if (cached.key === key) return cached.image
  }

  const context = [ev.wikiTitle || '', ev.imageQuery || '', ev.imageQueryAlt || ''].join(' ')
  let found = null
  let via = 'override'
  if (override && /^File:/i.test(override)) {
    const meta = await metaIfUsable(override, 1100, true)
    if (!meta) throw new Error(`override file unusable: ${override}`)
    found = meta
  }
  if (!found && override && !/^File:/i.test(override)) {
    found = (await resolveFromWikipedia(override, year)) || (await resolveFromCommonsSearch(override, year))
    via = 'override-query'
  }
  if (!found && ev.wikiTitle) {
    found = await resolveExactWikiTitle(ev.wikiTitle, context, year)
    via = found?.via || 'wiki-title'
  }
  if (!found) {
    const wordQuery = String(ev.imageQuery || '').trim()
    const queries = [...new Set([wordQuery, ev.imageQueryAlt, ...fallbackQueries(wordQuery)].filter(Boolean))]
    for (const q of queries) {
      found = (await resolveFromWikipedia(q, year)) || (await resolveFromCommonsSearch(q, year))
      if (found) { via = found.via; break }
      await sleep(150)
    }
  }
  if (!found) throw new Error(`no usable image (wikiTitle="${ev.wikiTitle || ''}", query="${ev.imageQuery || ''}")`)

  await mkdir(join('public', 'images', String(year)), { recursive: true })
  const bytes = await downloadImage(found, imgPath)
  // Auto-fetched historical images are labelled 资料图: their metadata date is
  // often the upload/restoration date rather than the date the photo was taken.
  const image = {
    src: `images/${year}/${String(ev.month).padStart(2, '0')}.jpg`,
    alt: ev.imageAlt,
    credit: found.credit,
    dateLabel: '资料图',
    kind: 'file',
    license: found.license,
    licenseUrl: licenseUrlFor(found.license),
    sourceUrl: found.sourceUrl,
    posterFocus: (found.height || 0) > (found.width || 0) * 1.12 ? '50% 22%' : '50% 50%',
  }
  await writeFile(cachePath, JSON.stringify({ key, image, found: { ...found, via: found.via || via, bytes } }, null, 2))
  return image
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
        const cached = JSON.parse(await readFile(join(CACHE_DIR, `${id}.json`), 'utf8'))
        console.log(`  ✓ ${id} ${ev.title} ← ${images[i].credit} [${images[i].license}] (${cached.found?.via || '?'})`)
      } catch (err) {
        failed += 1
        console.log(`  ✗ ${id} ${ev.title}: ${err.message}`)
        images[i] = null
      }
      await sleep(200)
    }
  })
  await Promise.all(workers)
  if (failed) {
    const failures = events.filter((_, i) => !images[i]).map((e) => ({ id: `${year}-${String(e.month).padStart(2, '0')}`, title: e.title, wikiTitle: e.wikiTitle, imageQuery: e.imageQuery, imageQueryAlt: e.imageQueryAlt }))
    await writeFile(join(CACHE_DIR, `${year}-failures.json`), JSON.stringify(failures, null, 2))
    console.log(`\n${year}: ${failed} image(s) failed; fix queries/overrides and rerun. See ${join(CACHE_DIR, `${year}-failures.json`)}`)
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
  const ok = await compileFile(file)
  if (!ok) allOk = false
}
if (!allOk) process.exitCode = 1
console.log('\nDone.')
