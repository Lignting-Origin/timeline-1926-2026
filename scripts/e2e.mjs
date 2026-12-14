#!/usr/bin/env node
/**
 * End-to-end browser checks for 人间月历.
 *
 *   npm run build
 *   node scripts/e2e.mjs            # starts a temporary `vite preview` and tests it
 *   BASE_URL=http://127.0.0.1:5173/ node scripts/e2e.mjs   # test an already running dev server
 *
 * Requires Google Chrome/Chromium; override with CHROME_PATH if needed.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import net from 'node:net'
import { chromium } from 'playwright-core'

const OUT = '.tmp/e2e'
await mkdir(OUT, { recursive: true })

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)
const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p))
if (!executablePath) {
  console.error('未找到 Chrome/Chromium，请设置 CHROME_PATH 环境变量。')
  process.exit(1)
}

let server = null
let BASE = process.env.BASE_URL

if (!BASE) {
  if (!existsSync('dist/index.html')) {
    console.error('未找到 dist/index.html，请先运行 npm run build。')
    process.exit(1)
  }
  const port = await new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port
      srv.close(() => resolve(p))
    })
  })
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    stdio: 'ignore',
  })
  BASE = `http://127.0.0.1:${port}/`
  let ready = false
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE)
      if (r.ok) { ready = true; break }
    } catch { /* keep waiting */ }
    await new Promise((r) => setTimeout(r, 250))
  }
  if (!ready) {
    server.kill()
    console.error('预览服务器启动失败。')
    process.exit(1)
  }
}

const results = []
let failed = 0
function check(name, cond, detail = '') {
  if (cond) {
    results.push(`  ✓ ${name}`)
  } else {
    failed += 1
    results.push(`  ✗ ${name}${detail ? `  [${detail}]` : ''}`)
  }
}
function section(title) { results.push(`\n${title}`) }

const browser = await chromium.launch({ executablePath, headless: true })
const consoleErrors = []
function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${label}: ${m.text()}`) })
  page.on('pageerror', (e) => consoleErrors.push(`${label}: ${e.message}`))
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  /* ====================== Desktop flow ====================== */
  section('一、封面与开场说明（1440×900）')
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const page = await desktop.newPage()
  watch(page, 'desktop')
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await sleep(1000)
  await page.screenshot({ path: `${OUT}/01-intro.png` })

  check('页面标题为《人间月历》', (await page.title()).includes('人间月历'))
  const introText = await page.locator('.intro').innerText()
  check('封面说明包含网站性质与目的', introText.includes('影像相册') && introText.includes('每个月只选一件大事'))
  check('封面提示已收录卷数与月份数', introText.includes('百年百卷 · 已收录') && introText.includes('个月'))
  check('开始按钮提示观看时长（默认 3 秒 → 约 36 秒）', introText.includes('观看约 36 秒') && introText.includes('12 页 · 默认每页 3 秒'))
  check('提示本机保存与纪念卡', introText.includes('只保存在你的浏览器本机') && introText.includes('纪念卡'))
  check('开始按钮可见且在首屏内', await page.locator('.start-btn').evaluate((el) => {
    const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0
  }))

  // Sources dialog from the cover
  await page.getByRole('button', { name: '影像与资料来源' }).click()
  await sleep(350)
  check('封面可打开“影像与资料来源”', await page.locator('.dialog-panel').isVisible())
  check('来源清单列出 12 张影像', (await page.locator('.credit-list li').count()) === 12)
  const dialogText = await page.locator('.dialog-panel').innerText()
  check('来源说明交代评论均由当代时评人拟写、不引古语', dialogText.includes('本卷 12 条评论均由当代时评人拟写') && dialogText.includes('不再引用古代名人语录'))
  check('来源说明交代本机存储', dialogText.includes('localStorage'))
  await page.screenshot({ path: `${OUT}/02-sources-dialog.png` })
  await page.keyboard.press('Escape')
  await sleep(300)
  check('Esc 可关闭来源弹窗', (await page.locator('.dialog-panel').count()) === 0)

  section('二、开始放映、版式与控件')
  await page.locator('.start-btn').click()
  await sleep(1100)
  check('点击开始进入放映', await page.locator('.player').isVisible())
  const dateText = (await page.locator('.date-block').innerText()).replace(/\s+/g, ' ')
  check('左上角显示 2026 年 一月', dateText.includes('2026') && dateText.includes('一月'))
  check('第一页标题正确', (await page.locator('.event-title').innerText()) === '美军突袭委内瑞拉')
  check('第一页评论与署名正确', (await page.locator('.quote-block').innerText()).replace(/\s+/g, '').includes('炮火之下，最先受苦的总是百姓') && (await page.locator('.quote-block').innerText()).includes('林素心'))
  check('图片为第一页真实图片且已加载', await page.locator('.photo-mount img').evaluate((img) => img.complete && img.naturalWidth > 500 && img.src.includes('01-venezuela')))
  await page.screenshot({ path: `${OUT}/03-playing.png` })

  const ctrl = page.locator('.ctrl-btn')
  check('底部恰有 5 个控制按钮', (await ctrl.count()) === 5)
  const labels = await ctrl.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  check('按钮顺序：降速 / 上一页 / 暂停 / 下一页 / 加速', JSON.stringify(labels) === JSON.stringify(['降低速度', '上一页', '暂停播放', '下一页', '增快速度']), labels.join(','))
  check('五个按钮只含图标、不含文字', await ctrl.evaluateAll((els) => els.every((el) => el.innerText.trim() === '' && el.querySelectorAll('svg').length === 1)))
  check('第一页上一页按钮禁用', await ctrl.nth(1).isDisabled())

  section('三、暂停档案与“盖章点赞”')
  await page.keyboard.press('Space')
  await sleep(700)
  check('空格暂停生效', await page.locator('.player.is-paused').count() === 1)
  check('暂停后档案卡出现', await page.locator('.archive-card').isVisible())
  check('暂停后图片置灰', (await page.locator('.photo-mount img').evaluate((el) => getComputedStyle(el).filter)).includes('grayscale'))
  check('暂停后标题评论让位', await page.locator('.captions').evaluate((el) => getComputedStyle(el).visibility === 'hidden' || Number(getComputedStyle(el).opacity) === 0))
  const archiveText1 = (await page.locator('.archive-card').evaluate((card) => {
    const body = card.querySelector('.archive-body')?.textContent || ''
    const also = card.querySelector('.archive-also')?.textContent || ''
    return (body + also).replace(/\s+/g, '')
  }))
  check('档案正文约 400 字（360–445）', archiveText1.length >= 360 && archiveText1.length <= 445, `当前 ${archiveText1.length}`)
  check('档案含“同月另记”', archiveText1.includes('同月另记'))
  check('点赞按钮在暂停时可见', await page.locator('.stamp-dock').isVisible())
  await page.screenshot({ path: `${OUT}/04-paused.png` })

  // every month's dossier fits the stage without inner scrolling at 1440×900
  let fitFailures = []
  for (let i = 0; i < 12; i++) {
    await page.locator('.tick').nth(i).click()
    await sleep(230)
    const info = await page.evaluate(() => {
      const card = document.querySelector('.archive-card')
      const dock = document.querySelector('.stamp-dock')
      const layer = document.querySelector('.archive-layer')
      const lr = layer.getBoundingClientRect(); const dr = dock.getBoundingClientRect()
      return {
        title: document.querySelector('.event-title')?.textContent,
        scrollable: card.scrollHeight > card.clientHeight + 1,
        dockInside: dr.bottom <= lr.bottom + 1,
        chars: ((card.querySelector('.archive-body')?.textContent || '') + (card.querySelector('.archive-also')?.textContent || '')).replace(/\s+/g, '').length,
      }
    })
    if (info.scrollable || !info.dockInside || info.chars < 360 || info.chars > 445) fitFailures.push(`${i + 1}月:${JSON.stringify(info)}`)
  }
  check('12 个月的档案与点赞按钮都完整落在画面内', fitFailures.length === 0, fitFailures.join(' | '))
  await page.locator('.tick').nth(0).click()
  await sleep(400)

  // like → unlike → keyboard L
  await page.locator('.stamp-dock').click()
  await sleep(450)
  check('点击“盖章点赞”后进入已珍藏状态', (await page.locator('.stamp-dock').getAttribute('aria-pressed')) === 'true')
  check('盖章后出现红色“珍藏”印', await page.locator('.archive-seal').isVisible())
  let stored = JSON.parse(await page.evaluate(() => localStorage.getItem('renjian-yueli:likes:v1')))
  check('点赞写入 localStorage（不联网）', JSON.stringify(stored) === JSON.stringify(['2026-01']), JSON.stringify(stored))
  await page.screenshot({ path: `${OUT}/05-liked.png` })

  await page.locator('.stamp-dock').click()
  await sleep(350)
  check('再次点击可取消珍藏', (await page.locator('.stamp-dock').getAttribute('aria-pressed')) === 'false')
  stored = JSON.parse(await page.evaluate(() => localStorage.getItem('renjian-yueli:likes:v1')))
  check('取消后 localStorage 同步清空', Array.isArray(stored) && stored.length === 0)
  await page.keyboard.press('l')
  await sleep(350)
  check('暂停时按 L 也可盖章', (await page.locator('.stamp-dock').getAttribute('aria-pressed')) === 'true')

  // resume with space while focus is on a button (must toggle exactly once)
  await page.locator('.stamp-dock').focus()
  await page.keyboard.press('Space')
  await sleep(450)
  check('焦点在按钮上时空格仍只切换一次并恢复播放', (await page.locator('.player.is-paused').count()) === 0)

  section('四、上下翻页、暂停浏览与速度调节')
  await page.keyboard.press('ArrowDown')
  await sleep(700)
  check('↓ 进入下一页', (await page.locator('.event-title').innerText()) === '美以空袭伊朗')
  check('年月同步更新为 2026 年 二月', (await page.locator('.date-block').innerText()).includes('二月'))
  await page.keyboard.press('ArrowUp')
  await sleep(700)
  check('↑ 回到上一页', (await page.locator('.event-title').innerText()) === '美军突袭委内瑞拉')
  await page.keyboard.press('ArrowUp')
  await sleep(300)
  check('首页再按 ↑ 不越界', (await page.locator('.event-title').innerText()) === '美军突袭委内瑞拉')

  // mouse click pause, then keyboard space to resume (regression for double toggle)
  await page.locator('.ctrl-btn.primary').click()
  await sleep(400)
  check('鼠标点击中央按钮可暂停', (await page.locator('.player.is-paused').count()) === 1)
  await page.keyboard.press('Space')
  await sleep(350)
  check('点击按钮后按空格不会重复切换', (await page.locator('.player.is-paused').count()) === 0)

  const speedChip = page.locator('.speed-chip')
  check('默认速度为每页 3 秒', (await speedChip.innerText()).replace(/\s+/g, '') === '每页3秒')
  await ctrl.nth(0).click()
  await sleep(220)
  check('降低速度 → 每页 5 秒', (await speedChip.innerText()).replace(/\s+/g, '') === '每页5秒')
  check('调速出现提示', (await page.locator('.toast').innerText()).includes('每页 5 秒'))
  await ctrl.nth(0).click()
  await sleep(220)
  check('再降速 → 每页 7 秒', (await speedChip.innerText()).replace(/\s+/g, '') === '每页7秒')
  await ctrl.nth(0).click()
  await sleep(220)
  check('再降速 → 每页 10 秒且减速按钮禁用', (await speedChip.innerText()).replace(/\s+/g, '') === '每页10秒' && await ctrl.nth(0).isDisabled())
  await ctrl.nth(4).click()
  await sleep(180)
  check('加速 → 每页 7 秒', (await speedChip.innerText()).replace(/\s+/g, '') === '每页7秒')
  await ctrl.nth(4).click()
  await sleep(180)
  check('加速 → 每页 5 秒', (await speedChip.innerText()).replace(/\s+/g, '') === '每页5秒')
  await ctrl.nth(4).click()
  await sleep(180)
  check('加速 → 回到默认每页 3 秒', (await speedChip.innerText()).replace(/\s+/g, '') === '每页3秒')
  await ctrl.nth(4).click()
  await sleep(180)
  check('加速 → 最快每页 2 秒且加速按钮禁用', (await speedChip.innerText()).replace(/\s+/g, '') === '每页2秒' && await ctrl.nth(4).isDisabled())
  await ctrl.nth(0).click()
  await sleep(200)
  check('减一档回到默认每页 3 秒', (await speedChip.innerText()).replace(/\s+/g, '') === '每页3秒')

  section('五、暂停时翻页收藏、继续、结束与持久化')
  // still on slide 1; pause, add likes on June (index 5) and December (index 11)
  await page.keyboard.press('Space')
  await sleep(400)
  await page.locator('.tick').nth(5).click()
  await sleep(500)
  check('暂停时可跳到六月并显示该月档案', (await page.locator('.archive-date').innerText()).includes('美加墨世界杯开幕'))
  await page.locator('.stamp-dock').click()
  await sleep(300)
  await page.keyboard.press('ArrowDown')
  await sleep(450)
  check('暂停时按 ↓ 仍停在该月档案', (await page.locator('.player.is-paused').count()) === 1 && (await page.locator('.archive-date').innerText()).includes('美国建国250周年'))
  await page.keyboard.press('Space')
  await sleep(400)
  await page.locator('.tick').nth(11).click()
  await sleep(500)
  await page.locator('.ctrl-btn.primary').click()
  await sleep(450)
  await page.locator('.stamp-dock').click()
  await sleep(350)
  stored = JSON.parse(await page.evaluate(() => localStorage.getItem('renjian-yueli:likes:v1')))
  check('已收藏 01 / 06 / 12 三个月', JSON.stringify(stored.sort()) === JSON.stringify(['2026-01', '2026-06', '2026-12']), JSON.stringify(stored))

  // reload → likes persisted → intro hint
  await page.reload({ waitUntil: 'networkidle' })
  await sleep(900)
  const introAgain = (await page.locator('.intro').innerText()).replace(/\s+/g, '')
  check('刷新后回到封面且保留本机珍藏', introAgain.includes('本机已珍藏3个瞬间'), introAgain.slice(-120))
  await page.locator('.start-btn').click()
  await sleep(900)
  check('再次开始从第一页重新放映', (await page.locator('.event-title').innerText()) === '美军突袭委内瑞拉')

  // jump to last and finish with ↓ while paused
  await page.keyboard.press('Space')
  await sleep(400)
  await page.locator('.tick').nth(11).click()
  await sleep(450)
  await page.keyboard.press('ArrowDown')
  await sleep(1600)
  check('最后一页按 ↓ 进入结束页', await page.locator('.ending').isVisible())

  section('六、结束页、纪念卡与 PNG 下载')
  await page.screenshot({ path: `${OUT}/06-ending.png` })
  const endingText = (await page.locator('.ending').innerText()).replace(/\s+/g, '')
  check('结束页汇总珍藏数量（3 枚）', endingText.includes('你在3个瞬间停驻'))
  check('纪念卡标记了被点赞的 3 个事件', (await page.locator('.poster-cell.is-liked').count()) === 3 && (await page.locator('.poster-seal').count()) === 3)
  const posterText = (await page.locator('.poster').innerText()).replace(/\s+/g, '')
  check('纪念卡显示已珍藏月份与总数', posterText.includes('已珍藏：01/06/12月') && posterText.includes('03枚珍藏印'))
  check('纪念卡列出全部 12 个月', (await page.locator('.poster-cell').count()) === 12)

  const downloadPromise = page.waitForEvent('download', { timeout: 60000 })
  await page.locator('.download-btn').click()
  const download = await downloadPromise
  const posterPath = `${OUT}/poster.png`
  await download.saveAs(posterPath)
  await sleep(600)
  const buf = await readFile(posterPath)
  const isPng = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  const w = buf.readUInt32BE(16); const h = buf.readUInt32BE(20)
  check('下载文件为 PNG 且尺寸 1640×2048', isPng && w === 1640 && h === 2048, `${w}×${h}, ${buf.length} bytes`)
  check('下载文件体积合理（> 500KB）', buf.length > 500_000, `${buf.length}`)
  check('下载文件名正确', download.suggestedFilename() === '人间月历-2026-我的时代切片.png', download.suggestedFilename())
  check('下载完成后显示成功提示', (await page.locator('.download-status').innerText()).includes('已保存到你的下载文件夹'))
  await page.screenshot({ path: `${OUT}/07-ending-downloaded.png` })

  // sources dialog on the ending screen
  await page.getByRole('button', { name: '影像与资料来源' }).click()
  await sleep(350)
  check('结束页也可打开来源弹窗', await page.locator('.dialog-panel').isVisible())
  check('弹窗提供清空本机珍藏按钮', await page.locator('.dialog-danger').isVisible())

  // clear likes via the dialog (confirm accepted)
  page.once('dialog', (d) => d.accept())
  await page.locator('.dialog-danger').click()
  await sleep(400)
  check('清空后弹窗内按钮消失', (await page.locator('.dialog-danger').count()) === 0)
  stored = JSON.parse(await page.evaluate(() => localStorage.getItem('renjian-yueli:likes:v1')))
  check('清空后 localStorage 为空', Array.isArray(stored) && stored.length === 0)
  await page.locator('.dialog-close').click()
  await sleep(350)
  check('清空后纪念卡取消所有印章', (await page.locator('.poster-cell.is-liked').count()) === 0)
  check('清空后结束文案切换为无珍藏', (await page.locator('.ending').innerText()).replace(/\s+/g, '').includes('这一卷你没有盖下珍藏印'))

  // home / replay navigation
  await page.getByRole('button', { name: '回到封面' }).click()
  await sleep(600)
  check('“回到封面”可返回封面', await page.locator('.intro').isVisible() && (await page.locator('.intro-returning').count()) === 0)
  await page.locator('.start-btn').click()
  await sleep(700)
  check('回到封面后可重新开始', await page.locator('.player').isVisible())
  await page.locator('.tick').nth(11).click()
  await sleep(400)
  await page.keyboard.press('ArrowDown')
  await sleep(1200)
  await page.locator('.ghost-btn').filter({ hasText: '再放一遍' }).click()
  await sleep(800)
  check('“再放一遍”回到第一页且默认 3 秒', (await page.locator('.event-title').innerText()) === '美军突袭委内瑞拉' && (await page.locator('.speed-chip').innerText()).replace(/\s+/g, '') === '每页3秒' && (await page.locator('.player.is-paused').count()) === 0)
  await desktop.close()

  /* ====================== Timing / auto-play ====================== */
  section('七、自动翻页节奏与自然结束（独立会话）')
  const timingCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const timing = await timingCtx.newPage()
  watch(timing, 'timing')
  await timing.goto(BASE, { waitUntil: 'networkidle' })
  await sleep(500)
  await timing.locator('.start-btn').click()
  await sleep(300)
  check('默认 3 秒：约 3 秒前仍停留在第一页', (await timing.locator('.event-title').innerText()) === '美军突袭委内瑞拉')
  await sleep(3200)
  check('默认 3 秒：自动翻到第二页', (await timing.locator('.event-title').innerText()) === '美以空袭伊朗', await timing.locator('.event-title').innerText())

  // slow down once → 5s, verify auto-advance after 5s (not before 4s)
  await timing.locator('.ctrl-btn').nth(0).click()
  await sleep(3900)
  check('改为 5 秒后，4 秒时尚未翻页', (await timing.locator('.event-title').innerText()) === '美以空袭伊朗')
  await sleep(1500)
  check('改为 5 秒后，约 5 秒自动翻到第三页', (await timing.locator('.event-title').innerText()) === '东亚共赏红月亮', await timing.locator('.event-title').innerText())

  // pause stops the clock; resume restarts the countdown
  await timing.keyboard.press('Space')
  await sleep(250)
  check('空格成功暂停计时', (await timing.locator('.player.is-paused').count()) === 1, `当前 ${await timing.locator('.event-title').textContent()}`)
  await sleep(6000)
  check('暂停 6 秒不会自动翻页', (await timing.locator('.event-title').textContent()) === '东亚共赏红月亮', `当前 ${await timing.locator('.event-title').textContent()}`)
  await timing.keyboard.press('Space')
  await sleep(2000)
  check('恢复后 2 秒仍在当前页', (await timing.locator('.event-title').innerText()) === '东亚共赏红月亮')
  await sleep(3500)
  check('恢复后约 5 秒自动翻到第四页', (await timing.locator('.event-title').innerText()) === '阿耳忒弥斯2号升空', await timing.locator('.event-title').innerText())

  // fastest speed + last slide → natural ending
  for (let i = 0; i < 4 && !(await timing.locator('.ctrl-btn').nth(4).isDisabled()); i++) {
    await timing.locator('.ctrl-btn').nth(4).click()
    await sleep(120)
  }
  await sleep(200)
  check('可调至最快每页 2 秒且按钮禁用', (await timing.locator('.speed-chip').innerText()).replace(/\s+/g, '') === '每页2秒' && await timing.locator('.ctrl-btn').nth(4).isDisabled())
  await timing.locator('.tick').nth(11).click()
  await sleep(500)
  check('跳到最后一页时仍为 2 秒速度', (await timing.locator('.event-title').innerText()) === '金正恩国事访华')
  await sleep(2100)
  check('最后一页放完后自动进入结束页', await timing.locator('.ending').isVisible())
  await timing.screenshot({ path: `${OUT}/08-ending-empty.png` })
  await timingCtx.close()

  /* ====================== Mobile flow ====================== */
  section('八、移动端（390×844）触控流程')
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const mobile = await mobileCtx.newPage()
  watch(mobile, 'mobile')
  await mobile.goto(BASE, { waitUntil: 'networkidle' })
  await mobile.evaluate(() => document.fonts.ready)
  await sleep(1000)
  await mobile.screenshot({ path: `${OUT}/09-mobile-intro.png` })
  check('移动端封面无横向溢出', await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.intro').scrollWidth <= innerWidth + 1))
  check('移动端开始按钮在首屏内', await mobile.locator('.start-btn').evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }))
  check('移动端封面标题不换行', await mobile.locator('.cover-title').evaluate((el) => { const cs = getComputedStyle(el); return cs.whiteSpace === 'nowrap' && el.getBoundingClientRect().height < parseFloat(cs.fontSize) * 1.8 }))
  await mobile.locator('.start-btn').click()
  await sleep(1000)
  await mobile.screenshot({ path: `${OUT}/10-mobile-playing.png` })
  check('移动端控制按钮全部在屏幕内', await mobile.locator('.control-row').evaluate((row) => [...row.querySelectorAll('.ctrl-btn')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight })))
  check('移动端无横向滚动', await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await mobile.locator('.ctrl-btn.primary').tap()
  await sleep(650)
  check('移动端点击中央按钮暂停', (await mobile.locator('.player.is-paused').count()) === 1)
  check('移动端档案卡无需内部滚动', await mobile.locator('.archive-card').evaluate((el) => el.scrollHeight <= el.clientHeight + 1))
  await mobile.screenshot({ path: `${OUT}/11-mobile-paused.png` })
  await mobile.locator('.stamp-dock').tap()
  await sleep(500)
  check('移动端盖章点赞生效', (await mobile.locator('.stamp-dock').getAttribute('aria-pressed')) === 'true' && await mobile.locator('.archive-seal').isVisible())
  await mobile.locator('.tick').nth(11).tap()
  await sleep(500)
  await mobile.keyboard.press('ArrowDown')
  await sleep(1400)
  check('移动端进入结束页且纪念卡有 1 枚印章', await mobile.locator('.ending').isVisible() && (await mobile.locator('.poster-cell.is-liked').count()) === 1)
  check('移动端纪念卡不超出屏幕宽度', await mobile.locator('.poster-viewport').evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 }))
  await mobile.screenshot({ path: `${OUT}/12-mobile-ending.png` })
  await mobileCtx.close()

  section('九、运行期错误')
  check('全程无控制台错误或未捕获异常', consoleErrors.length === 0, consoleErrors.join(' | '))
} catch (err) {
  failed += 1
  results.push(`\n  ✗ 脚本异常：${err.message}`)
  console.error(err)
} finally {
  await browser.close()
  if (server) server.kill()
}

console.log(results.join('\n'))
console.log(`\n${failed === 0 ? '全部通过' : `${failed} 项失败`}：${results.filter((l) => l.startsWith('  ✓')).length} 项通过，${failed} 项失败。`)
if (failed > 0) process.exitCode = 1
