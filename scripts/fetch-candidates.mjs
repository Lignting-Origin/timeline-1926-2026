#!/usr/bin/env node
/** Download inspection thumbnails for candidate Commons files into .tmp/candidates */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const UA = 'Timeline1926Builder/1.0 (local history exhibition prototype; contact: dev@example.com)'
const groups = {
  jan: [
    'File:Nicolas Maduro on board the USS Iwo Jima.jpg',
    'File:Nicolás Maduro being escorted by the DEA.jpg',
  ],
  feb: [
    'File:Operation-Roaring-Lion-0022.jpg',
    'File:Operation-Roaring-Lion-0026.jpg',
    'File:Operation-Roaring-Lion-0046.jpg',
    'File:Ali Khamenei 2026.02.12.jpg',
  ],
  mar: [
    'File:Lunar Eclipse 3 March 2026.jpg',
    'File:March 3rd 2026 Total Lunar Eclipse from Richland, Michigan.jpg',
    'File:Lunar Eclipse March 2026 Davis CA.jpg',
  ],
  apr: [
    'File:Artemis II Launch (NHQ202604010307).jpg',
    'File:Artemis II Launch (NHQ202604010307, vertical crop).jpg',
  ],
  may: [
    'File:Donald Trump visit to China, May 2026 P20260514DT-0816 (cropped).jpg',
    'File:Donald Trump visit to China, May 2026 P20260514DT-0820 (cropped).jpg',
    'File:Donald Trump visit to China, May 2026 P20260514DT-1182 (cropped).jpg',
    'File:Donald Trump visit to China, May 2026 P20260514DT-1621 (cropped).jpg',
    'File:Donald Trump visit to China, May 2026 P20260514DT-1671 (cropped).jpg',
  ],
  jun: [
    'File:Conclusion of the 2026 World Cup Opening Ceremony.jpg',
    'File:Conclusion of the 2026 World Cup Opening Ceremony 2.jpg',
    'File:J Balvin at the opening ceremony of the 2026 World Cup 2.jpg',
    'File:The Greenshoe of the SpaceX IPO (55332111904).jpg',
  ],
  jul: [
    'File:Salute to America (NHQ202607050002).jpg',
    'File:July 4, 2026 fireworks in Flower Mound.jpg',
    'File:State funeral of Ali Khamenei.jpg',
  ],
  aug: [
    'File:الأمير محمد بن سلمان يوقّع اتفاقية حلف مكة الدفاعي بحضور أردوغان وشهباز شريف في قصر الصفا بمكة المكرمة (1448هـ - 2026م).jpg',
    'File:الأمير محمد بن سلمان يحمل نسخة من اتفاقية حلف مكة الدفاعي بحضور أردوغان وشهباز شريف في قصر الصفا بمكة المكرمة (1448هـ - 2026م).jpg',
  ],
  sep: [
    'File:Hands off Greenland protests, Copenhagen, 2026.jpg',
    'File:Hands off Greenland protest against Donald Trump in Copenhagen.jpg',
    'File:Hands off Greenland protest by Christian Ursilva (3).jpg',
  ],
  oct: [
    'File:Aerial view of Apple Park dllu.jpg',
    'File:Apple Park Inner.jpg',
    'File:Protestors at Paramount Pictures Melrose Gate, January 2026.jpg',
    'File:Paramount Pictures Melrose Gate entrance.jpg',
  ],
  nov: [
    'File:"I Voted" Sticker from Palm Beach County during the 2026 Midterm Elections.jpg',
    'File:NASA astronauts Luke Delaney, Anil Menon, and Jessica Watkins (iss075e0254975).jpg',
    'File:US midterm elections in Texas Sign "Republicans Who Stay Home Elect Democrats" "Rural Voices Matter" (55628327083).jpg',
  ],
  dec: [
    'File:Kim Jong-un (2026).jpg',
    'File:World leaders attending the 2025 China Victory Day Parade.jpg',
    'File:Kim Jong-un e Xi Jinping.png',
  ],
}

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
      await new Promise((r) => setTimeout(r, 800 * (i + 1)))
    }
  }
  throw lastErr
}

const outRoot = '.tmp/candidates'
await mkdir(outRoot, { recursive: true })
const index = []
for (const [group, titles] of Object.entries(groups)) {
  const dir = join(outRoot, group)
  await mkdir(dir, { recursive: true })
  for (const [i, title] of titles.entries()) {
    const url = new URL('https://commons.wikimedia.org/w/api.php')
    url.search = new URLSearchParams({
      action: 'query', format: 'json', titles: title, prop: 'imageinfo',
      iiprop: 'url|extmetadata|size', iiurlwidth: '900',
    })
    try {
      const data = await getJson(url)
      const p = Object.values(data.query?.pages ?? {})[0]
      if (!p?.imageinfo?.[0]) { console.log(`MISSING ${group}: ${title}`); continue }
      const ii = p.imageinfo[0]
      const m = ii.extmetadata ?? {}
      const ext = ii.thumburl.split('?')[0].split('.').pop().toLowerCase() || 'jpg'
      const file = join(dir, `${i + 1}.${ext}`)
      const res = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } })
      if (!res.ok) throw new Error(`thumb HTTP ${res.status}`)
      await writeFile(file, Buffer.from(await res.arrayBuffer()))
      const meta = {
        group, index: i + 1, file, title,
        width: ii.width, height: ii.height, license: strip(m.LicenseShortName?.value ?? ''),
        artist: strip(m.Artist?.value ?? ''), credit: strip(m.Credit?.value ?? ''),
        description: strip(m.ImageDescription?.value ?? '').slice(0, 400),
        date: strip(m.DateTimeOriginal?.value ?? ''),
        page: ii.descriptionurl,
      }
      index.push(meta)
      console.log(`OK ${file} (${ii.width}x${ii.height}) ${meta.license} | ${title}`)
    } catch (err) {
      console.log(`FAIL ${group}: ${title} -> ${err.message}`)
    }
    await new Promise((r) => setTimeout(r, 250))
  }
}
await writeFile(join(outRoot, 'index.json'), JSON.stringify(index, null, 2))
console.log(`\nSaved ${index.length} candidates; index at ${join(outRoot, 'index.json')}`)
