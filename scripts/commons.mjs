#!/usr/bin/env node
/**
 * Small helper around the Wikimedia Commons API.
 * Usage:
 *   node scripts/commons.mjs search "Artemis II launch" [limit]
 *   node scripts/commons.mjs cat "Category:2026 United States midterm elections" [limit]
 *   node scripts/commons.mjs info "File:Example.jpg" [thumbWidth]
 *   node scripts/commons.mjs thumbs <outDir> "File:A.jpg" "File:B.jpg" ...
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const UA = 'Timeline1926Builder/1.0 (local history exhibition prototype; contact: dev@example.com)'

async function getJson(url, tries = 5) {
  let lastErr
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 700 * (i + 1)))
    }
  }
  throw lastErr
}

function strip(html = '') {
  return String(html)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function summarizePage(p) {
  const ii = p.imageinfo?.[0] ?? {}
  const m = ii.extmetadata ?? {}
  return {
    title: p.title,
    width: ii.width,
    height: ii.height,
    mime: ii.mime,
    thumburl: ii.thumburl,
    url: ii.url,
    descriptionurl: ii.descriptionurl,
    license: strip(m.LicenseShortName?.value ?? ''),
    artist: strip(m.Artist?.value ?? '').slice(0, 180),
    credit: strip(m.Credit?.value ?? '').slice(0, 180),
    description: strip(m.ImageDescription?.value ?? '').slice(0, 320),
    date: strip(m.DateTimeOriginal?.value ?? m.DateTime?.value ?? '').slice(0, 40),
  }
}

async function query(params) {
  const url = new URL('https://commons.wikimedia.org/w/api.php')
  url.search = new URLSearchParams({ format: 'json', ...params })
  return getJson(url)
}

function printPage(s) {
  console.log(`\n${s.title}\n  ${s.width}x${s.height} ${s.mime} | ${s.license} | ${s.date}\n  artist: ${s.artist}\n  credit: ${s.credit}\n  desc: ${s.description}\n  page: ${s.descriptionurl}`)
}

const [mode, ...rest] = process.argv.slice(2)
try {
  if (mode === 'search') {
    const queryText = rest[0]
    const limit = Number(rest[1] || 8)
    const data = await query({
      action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: String(limit), gsrsearch: queryText,
      prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '640',
    })
    const pages = Object.values(data.query?.pages ?? {})
    if (!pages.length) console.log('(no results)')
    for (const p of pages) printPage(summarizePage(p))
  } else if (mode === 'cat') {
    const category = rest[0]
    const limit = Number(rest[1] || 30)
    const data = await query({
      action: 'query', generator: 'categorymembers', gcmtitle: category, gcmtype: 'file', gcmlimit: String(limit),
      prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '640',
    })
    const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => a.title.localeCompare(b.title))
    if (!pages.length) console.log('(no results)')
    for (const p of pages) console.log(`${p.title}  [${p.imageinfo?.[0]?.width}x${p.imageinfo?.[0]?.height}] (${strip(p.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value ?? '')})`)
  } else if (mode === 'info') {
    const title = rest[0]
    const width = Number(rest[1] || 1600)
    const data = await query({
      action: 'query', titles: title, prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: String(width),
    })
    for (const p of Object.values(data.query?.pages ?? {})) console.log(JSON.stringify(summarizePage(p), null, 2))
  } else if (mode === 'thumbs') {
    const outDir = rest[0]
    const titles = rest.slice(1)
    await mkdir(outDir, { recursive: true })
    const results = []
    for (const [i, title] of titles.entries()) {
      const data = await query({
        action: 'query', titles: title, prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '900',
      })
      const p = Object.values(data.query?.pages ?? {})[0]
      if (!p?.imageinfo?.[0]) { console.log(`MISSING ${title}`); continue }
      const s = summarizePage(p)
      const ext = s.thumburl?.split('?')[0].split('.').pop()?.toLowerCase() || 'jpg'
      const file = join(outDir, `${String(i + 1).padStart(2, '0')}.${ext}`)
      const res = await fetch(s.thumburl, { headers: { 'User-Agent': UA } })
      if (!res.ok) { console.log(`FAIL ${res.status} ${title}`); continue }
      await writeFile(file, Buffer.from(await res.arrayBuffer()))
      results.push({ ...s, file })
      console.log(`OK ${file} <- ${title}`)
    }
    await writeFile(join(outDir, 'index.json'), JSON.stringify(results, null, 2))
    console.log(`Saved index: ${join(outDir, 'index.json')}`)
  } else {
    console.log('Usage: node scripts/commons.mjs search "query" [limit] | cat "Category:..." [limit] | info "File:..." [width] | thumbs outDir "File:A" ...')
  }
} catch (err) {
  console.error('ERROR:', err.message)
  process.exitCode = 1
}
