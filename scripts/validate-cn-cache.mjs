#!/usr/bin/env node
/** Remove cached domestic image picks that violate the final relevance rules. */
import fs from 'node:fs'

const GENERIC = /(?:出版|签署|签订|就任|成立|创建|宣告|宣布|举行|开幕|举办|开始|结束|爆发|发生|逝世|去世|当选|连任|上任|通过|生效|加入|退出|发起|启动|发表|上映|播出|发行|夺冠|获胜|胜选|大胜|访问|访华|会谈|条约|协定|会议|战争|革命|危机|事件|问题|计划|法|日|年)/g
const BLOCK_TITLE = /(?:壁纸|表情包|素材|模板|海报|封面设计|插画|卡通|动漫|游戏|logo|Logo|LOGO|淘宝|天猫|京东|当当|现货|优惠|折扣|报价|购买|包邮|PSD|psd|高清下载|免费下载|简笔画|头像|纪念币|邮票|讲座|预告|门票|拍卖)/
const BLOCK_HOST = /(?:taobao|tmall|alicdn|jd\.com|amazon\.|nipic|58pic|699pic|huitu|zcool|veer|dreamstime|shutterstock|gettyimages|alamy|icphoto|123rf|turbosquid|netbian|qianqian|cheetahfun|qiubiaoqing|huaban|duitang|csdn|pconline|mydrivers|baike\.so\.com|3ddayin|skjcsc|ach-wisdom|faiusr|rssmeet|yidianzixun|askpanda|kfzimg|kongfz|taocdn|360docs)/i
const distinctive = (title) => String(title || '').replace(GENERIC, ' ').replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, ' ').split(/\s+/).filter((w) => w.length >= 2)
function chunks(ev) {
  const out = new Set()
  for (const w of distinctive(ev.title)) for (let n = 2; n <= Math.min(4, w.length); n++) for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n))
  return [...out]
}
const enTokens = (ev) => [...new Set(`${ev.wikiTitle || ''} ${ev.imageQuery || ''}`.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !/^(?:19|20)\d{2}$/.test(w)))].slice(0, 12)
function ok(ev, year, title, host, imgHost) {
  if (BLOCK_TITLE.test(title)) return false
  if (BLOCK_HOST.test(host) || BLOCK_HOST.test(imgHost)) return false
  const ys = [...title.matchAll(/(?:19|20)\d{2}/g)].map((m) => +m[0])
  if (ys.length && !ys.includes(year)) return false
  const histWord = /(老照片|历史照片|历史影像|珍贵|旧照|资料图|档案|纪实|年前)/.test(title)
  if (!ys.includes(year) && !histWord) return false
  const big = chunks(ev).filter((w) => w.length >= 3)
  const h = title.toLowerCase()
  const dm = big.length ? big.some((w) => h.includes(w.toLowerCase())) : chunks(ev).some((w) => h.includes(w.toLowerCase()))
  const eh = enTokens(ev).some((w) => h.includes(w))
  return dm || eh
}
let checked = 0, removed = 0
for (const f of fs.readdirSync('.work/cn-images-cache')) {
  if (!f.endsWith('.json')) continue
  const m = f.match(/^(\d{4})-(\d{2})\.json$/)
  if (!m) continue
  const year = +m[1], month = +m[2]
  const rawPath = `editorial/raw/${year}.json`
  if (!fs.existsSync(rawPath)) continue
  const ev = JSON.parse(fs.readFileSync(rawPath, 'utf8')).events.find((e) => e.month === month)
  if (!ev) continue
  const c = JSON.parse(fs.readFileSync('.work/cn-images-cache/' + f, 'utf8'))
  checked++
  if (c.query === 'override') continue
  const title = c.found?.title || ''
  const host = (() => { try { return new URL(c.found.page || c.image.sourceUrl).hostname } catch { return '' } })()
  const imgHost = (() => { try { return new URL(c.found.img).hostname } catch { return '' } })()
  if (!ok(ev, year, title, host, imgHost)) {
    removed++
    fs.rmSync('.work/cn-images-cache/' + f, { force: true })
    const dir = `public/images/${year}`
    if (fs.existsSync(dir)) for (const p of fs.readdirSync(dir).filter((x) => x.startsWith(m[2] + '.'))) fs.rmSync(dir + '/' + p, { force: true })
    console.log('removed', `${year}-${m[2]}`, title.slice(0, 44))
  }
}
console.log('checked', checked, 'removed', removed)
