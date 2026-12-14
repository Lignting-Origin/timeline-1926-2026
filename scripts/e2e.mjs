#!/usr/bin/env node
/**
 * End-to-end browser checks for 人间月历 (five 20-year volumes edition).
 *
 *   npm run build
 *   node scripts/e2e.mjs            # starts a temporary `vite preview` and tests it
 *   BASE_URL=http://127.0.0.1:5173/ node scripts/e2e.mjs   # test an already running dev server
 *
 * Requires Google Chrome/Chromium; override with CHROME_PATH if needed.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import net from 'node:net'
import { chromium } from 'playwright-core'

const OUT = '.tmp/e2e'
await mkdir(OUT, { recursive: true })

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.HOME ? `${process.env.HOME}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome` : undefined,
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
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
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
  if (cond) results.push(`  ✓ ${name}`)
  else { failed += 1; results.push(`  ✗ ${name}${detail ? `  [${detail}]` : ''}`) }
}
function section(title) { results.push(`\n${title}`) }

const browser = await chromium.launch({ executablePath, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] })
const consoleErrors = []
function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${label}: ${m.text()}`) })
  page.on('pageerror', (e) => consoleErrors.push(`${label}: ${e.message}`))
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  /* ====================== Desktop flow ====================== */
  section('一、封面与新结构')
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })
  const page = await desktop.newPage()
  watch(page, 'desktop')
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await sleep(500)

  const headline = (await page.locator('.intro-headline').innerText()).replace(/\s+/g, '')
  check('封面标题为“一百年，一千二百个月”', headline.includes('一百年') && headline.includes('一千二百个月'), headline)
  check('封面显示 5 个二十年年卷', (await page.locator('.volume-tab').count()) === 5)
  check('封面显示 20 个年份票', (await page.locator('.year-ticket').count()) === 20 && (await page.locator('.year-ticket.is-selected').innerText()) === '2026')
  const meta = await page.locator('.start-meta').innerText()
  check('播放时长按整卷 240 页显示', meta.includes('240 页') && meta.includes('约 12 分钟'), meta.replace(/\n/g, ' '))
  await page.screenshot({ path: `${OUT}/01-cover.png` })

  section('二、背景音乐按钮')
  const music = page.locator('.music-toggle')
  check('音乐按钮在封面可见', await music.isVisible())
  const before = await music.getAttribute('aria-pressed')
  await music.click()
  await sleep(250)
  const after = await music.getAttribute('aria-pressed')
  check('点击音乐按钮可切换播放状态', before !== after, `${before} → ${after}`)
  await music.click()

  section('三、封面入口：每年速览 / 全局点赞报告 / 导出视频')
  await page.getByRole('button', { name: /每年速览/ }).click()
  await sleep(250)
  check('每年速览弹窗列出 12 个月', (await page.locator('.overview-dialog').isVisible()) && (await page.locator('.overview-cell').count()) === 12)
  await page.screenshot({ path: `${OUT}/02-year-overview.png` })
  await page.keyboard.press('Escape')
  await sleep(200)
  check('Esc 可关闭每年速览', (await page.locator('.overview-dialog').count()) === 0)

  await page.getByRole('button', { name: /全局点赞报告/ }).click()
  await sleep(200)
  check('全局点赞报告弹窗可打开', await page.locator('.report-dialog').isVisible())
  await page.keyboard.press('Escape')
  await sleep(200)

  await page.getByRole('button', { name: /快速导出本卷视频/ }).click()
  await sleep(200)
  check('导出视频弹窗含 240 页与速度选项', (await page.locator('.export-dialog').isVisible()) && (await page.locator('.export-dialog select option').count()) >= 3)
  await page.locator('.export-dialog').getByRole('button', { name: '开始导出' }).click()
  await sleep(2600)
  check('导出录制出现进度', await page.locator('.export-progress').isVisible())
  await page.locator('.export-dialog').getByRole('button', { name: '取消录制' }).click()
  await sleep(500)
  check('取消导出后回到待开始状态', (await page.locator('.export-progress').count()) === 0 && (await page.locator('.export-dialog').getByRole('button', { name: '开始导出' }).count()) === 1)
  await page.locator('.export-dialog .ghost-btn', { hasText: '关闭' }).click()
  await sleep(200)

  section('四、播放器：240 页、滚轮翻页、点击图片暂停')
  await page.getByRole('button', { name: /启封放映/ }).click()
  await sleep(900)
  check('整卷从 2007 年一月开头播放', (await page.locator('.date-year').innerText()) === '2007' && (await page.locator('.date-month').innerText()) === '一月')
  check('页数计数为 01 / 240', (await page.locator('.counter').innerText()).replace(/\s+/g, '') === '01/240')
  check('进度条按 20 年显示', (await page.locator('.timeline .year-tick').count()) === 20)

  const fig = page.locator('.photo-mount')
  const box = await fig.boundingBox()
  if (box) {
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.3)
    await sleep(150)
    const ry = await fig.evaluate((el) => el.style.getPropertyValue('--ry'))
    check('hover 图片产生 3D 倾斜变量', ry !== '' && ry !== '0deg', ry)
    await page.mouse.move(10, 10)
  }
  await page.mouse.move(640, 430)
  await page.mouse.wheel(0, 200)
  await sleep(550)
  check('向下滚动翻到下一页', (await page.locator('.counter').innerText()).replace(/\s+/g, '') === '02/240')
  await sleep(150)
  await page.mouse.wheel(0, -200)
  await sleep(650)
  check('向上滚动翻回上一页', (await page.locator('.counter').innerText()).replace(/\s+/g, '') === '01/240')

  await page.locator('.photo-mount').click()
  await sleep(350)
  check('点击图片暂停并展开档案卡', (await page.locator('.player.is-paused').count()) === 1 && (await page.locator('.archive-card').isVisible()))
  check('档案卡标注维度分数', (await page.locator('.archive-scores .score-chip').count()) >= 1)
  check('暂停时才显示选年份按钮', await page.locator('.paused-year-btn').isVisible())
  await page.screenshot({ path: `${OUT}/03-paused-archive.png` })

  await page.locator('.stamp-dock').click()
  await sleep(250)
  check('点赞（盖章）生效并持久化到本机', (await page.locator('.stamp-dock').getAttribute('aria-pressed')) === 'true' && (await page.locator('.archive-seal').isVisible()))

  section('五、暂停时选择年份')
  await page.locator('.paused-year-btn').click()
  await sleep(250)
  check('选年弹窗列出当前卷 20 个年份', (await page.locator('.year-dialog').isVisible()) && (await page.locator('.year-dialog .year-ticket').count()) === 20)
  await page.locator('.year-dialog .year-ticket', { hasText: '2010' }).click()
  await sleep(500)
  check('选择年份后跳到 2010 年一月并继续播放', (await page.locator('.date-year').innerText()) === '2010' && (await page.locator('.date-month').innerText()) === '一月' && (await page.locator('.player.is-paused').count()) === 0)

  await page.locator('.photo-mount').click()
  await sleep(250)
  await page.keyboard.press('Escape')
  await sleep(350)
  check('Esc 退出到封面', (await page.locator('.intro').count()) === 1)

  section('六、结束页：文字清单 + 关键词云 + 时代人格报告')
  await page.getByRole('button', { name: /启封放映/ }).click()
  await sleep(700)
  await page.locator('.timeline .year-tick').last().click()
  await sleep(300)
  await page.locator('.photo-mount').click()
  await sleep(250)
  for (let i = 0; i < 13; i++) { await page.keyboard.press('ArrowDown'); await sleep(60) }
  await sleep(500)
  const ended = (await page.locator('.ending').count()) === 1
  check('翻到最后一页进入结束页', ended)
  if (ended) {
    check('结束页不再展示图片', (await page.locator('.ending img').count()) === 0)
    check('结束页列出点赞事件', (await page.locator('.report-like-item').count()) >= 1)
    check('结束页显示关键词云', (await page.locator('.cloud-word').count()) >= 1)
    check('结束页给出时代人格类型与维度分', (await page.locator('.report-archetype-title').count()) === 1 && (await page.locator('.report-dim-row').count()) === 7)
    await page.screenshot({ path: `${OUT}/04-ending-report.png` })
    await page.getByRole('button', { name: '回到封面' }).click()
    await sleep(350)
    await page.getByRole('button', { name: /全局点赞报告/ }).click()
    await sleep(250)
    check('封面全局点赞报告汇总跨年点赞', (await page.locator('.report-dialog .report-like-item').count()) >= 1 && (await page.locator('.report-dialog .cloud-word').count()) >= 1)
    await page.screenshot({ path: `${OUT}/05-global-report.png` })
    await page.keyboard.press('Escape')
  }
  await desktop.close()

  /* ====================== Mobile flow ====================== */
  section('七、移动端回归')
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const mobile = await mobileCtx.newPage()
  watch(mobile, 'mobile')
  await mobile.goto(BASE, { waitUntil: 'networkidle' })
  await mobile.evaluate(() => document.fonts.ready)
  await sleep(600)
  const w = await mobile.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: innerWidth, intro: document.querySelector('.intro')?.scrollWidth ?? 0 }))
  check('移动端封面无横向溢出', w.doc <= w.win + 1 && w.intro <= w.win + 1, JSON.stringify(w))
  check('移动端音乐按钮可见', await mobile.locator('.music-toggle').isVisible())
  await mobile.screenshot({ path: `${OUT}/06-mobile-cover.png` })
  await mobile.getByRole('button', { name: /每年速览/ }).click()
  await sleep(300)
  const mw = await mobile.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: innerWidth }))
  check('移动端每年速览无横向溢出', (await mobile.locator('.overview-cell').count()) === 12 && mw.doc <= mw.win + 1, JSON.stringify(mw))
  await mobile.keyboard.press('Escape')
  await sleep(200)
  await mobile.getByRole('button', { name: /启封放映/ }).click()
  await sleep(700)
  await mobile.locator('.photo-mount').tap()
  await sleep(400)
  check('移动端点击图片暂停', (await mobile.locator('.player.is-paused').count()) === 1)
  check('移动端档案卡无需内部滚动', await mobile.locator('.archive-card').evaluate((el) => el.scrollHeight <= el.clientHeight + 1))
  check('移动端暂停后显示选年份按钮', await mobile.locator('.paused-year-btn').isVisible())
  await mobile.screenshot({ path: `${OUT}/07-mobile-paused.png` })
  await mobileCtx.close()

  section('八、运行期错误')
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
