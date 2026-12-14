#!/usr/bin/env node
/**
 * Download hand-picked Commons files at a given width.
 * Usage: node scripts/fetch-pick.mjs <list.json> [outDir]
 * list.json: [{ "slug": "2026-01", "title": "File:...", "width": 1800 }, ...]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const UA = 'Timeline1926Builder/1.0 (local history exhibition prototype; contact: dev@example.com)'
const listPath = process.argv[2]
const outDir = process.argv[3] || 'public/images'
const list = JSON.parse(await readFile(listPath, 'utf8'))
await mkdir(outDir, { recursive: true })
const manifest = []
const strip = (html = '') => String(html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

async function getJson(url, tries = 5) {
  let lastErr
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 900 * (i + 1)))
    }
  }
  throw lastErr
}

for (const item of list) {
  const width = String(item.width || 1800)
  const api = new URL('https://commons.wikimedia.org/w/api.php')
  api.search = new URLSearchParams({
    action: 'query', format: 'json', titles: item.title, prop: 'imageinfo',
    iiprop: 'url|extmetadata|size', iiurlwidth: width,
  })
  try {
    let data = await getJson(api)
    let p = Object.values(data.query?.pages ?? {})[0]
    if (!p?.imageinfo?.[0]) throw new Error('page missing')
    let ii = p.imageinfo[0]
    let thumb = ii.thumburl || ii.url
    let res = await fetch(thumb, { headers: { 'User-Agent': UA, Referer: 'https://commons.wikimedia.org/' } })
    if (!res.ok) {
      // Retry once with original file as fallback when a thumbnail rendering is rate-limited.
      await new Promise((r) => setTimeout(r, 1200))
      res = await fetch(ii.url, { headers: { 'User-Agent': UA, Referer: 'https://commons.wikimedia.org/' } })
      if (res.ok) thumb = ii.url
    }
    if (!res.ok) throw new Error(`download HTTP ${res.status}`)
    const ctype = res.headers.get('content-type') || ''
    if (!ctype.startsWith('image/')) throw new Error(`unexpected content-type ${ctype}`)
    const ext = ctype.includes('png') ? 'png' : ctype.includes('webp') ? 'webp' : 'jpg'
    const file = join(outDir, `${item.slug}.${ext}`)
    await writeFile(file, Buffer.from(await res.arrayBuffer()))
    const m = ii.extmetadata ?? {}
    const meta = {
      slug: item.slug, file, title: item.title,
      width: ii.width, height: ii.height,
      license: strip(m.LicenseShortName?.value ?? ''),
      licenseUrl: strip(m.LicenseUrl?.value ?? ''),
      artist: strip(m.Artist?.value ?? ''),
      credit: strip(m.Credit?.value ?? ''),
      description: strip(m.ImageDescription?.value ?? '').slice(0, 500),
      date: strip(m.DateTimeOriginal?.value ?? m.DateTime?.value ?? ''),
      page: ii.descriptionurl,
      originalUrl: ii.url,
    }
    manifest.push(meta)
    console.log(`OK ${file} (${ii.width}x${ii.height}) ${meta.license}${res.url === ii.url ? ' [original]' : ''} <- ${item.title}`)
  } catch (err) {
    console.log(`FAIL ${item.slug}: ${err.message}`)
  }
  await new Promise((r) => setTimeout(r, 500))
}
await writeFile(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(`\nSaved ${manifest.length}/${list.length}. Manifest: ${join(outDir, 'manifest.json')}`)
