import type { HistoryEvent } from '../data/types'
import type { VolumeGroup } from '../data/volumes'
import { assetUrl } from './assets'
import { bgm } from './bgm'
import { MONTHS_CN } from './constants'

/**
 * Export a whole 20-year volume (240 pages) to WebM in the browser. Recording is
 * real-time: the canvas + live BGM audio are captured by MediaRecorder, so the
 * wall-clock time equals pages × secondsPerPage. No server is involved.
 */

interface ExportOptions {
  group: VolumeGroup
  secondsPerPage: number
  onProgress?: (done: number, total: number) => void
  signal?: AbortSignal
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Export cancelled', 'AbortError')); return }
    const t = window.setTimeout(() => { cleanup(); resolve() }, ms)
    const onAbort = () => { window.clearTimeout(t); cleanup(); reject(new DOMException('Export cancelled', 'AbortError')) }
    const cleanup = () => signal?.removeEventListener('abort', onAbort)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const ch of Array.from(text)) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line)
      line = ch
    } else {
      line += ch
    }
  }
  if (line) lines.push(line)
  return lines
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed: ' + src))
    img.src = src
  })
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / scale
  const sh = h / scale
  const sx = (img.naturalWidth - sw) / 2
  const sy = Math.min((img.naturalHeight - sh) * 0.3, (img.naturalHeight - sh) / 2)
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

function drawPage(ctx: CanvasRenderingContext2D, ev: HistoryEvent, group: VolumeGroup, i: number, total: number, img: HTMLImageElement | null): void {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#1c130d')
  g.addColorStop(0.55, '#241810')
  g.addColorStop(1, '#0f0a07')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  // header
  ctx.fillStyle = 'rgba(214, 178, 114, 0.92)'
  ctx.font = '600 22px "Noto Serif SC", "Songti SC", serif'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(`人间月历 · ${group.title} ${group.start}—${group.end}`, 64, 64)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(214, 178, 114, 0.75)'
  ctx.font = '500 20px "Noto Serif SC", "Songti SC", serif'
  ctx.fillText(`${String(i + 1).padStart(3, '0')} / ${String(total).padStart(3, '0')}`, W - 64, 64)
  ctx.textAlign = 'left'

  // photo frame
  const px = 64, py = 104, pw = 700, ph = 486
  ctx.fillStyle = '#efe4cf'
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 28
  ctx.shadowOffsetY = 12
  ctx.fillRect(px, py, pw, ph)
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  if (img) drawCover(ctx, img, px + 12, py + 12, pw - 24, ph - 24)

  // right column
  const cx = 824
  ctx.fillStyle = '#d9b979'
  ctx.font = '700 72px "Noto Serif SC", "Songti SC", serif'
  ctx.fillText(String(ev.year), cx, 180)
  ctx.fillStyle = 'rgba(236, 220, 190, 0.92)'
  ctx.font = '500 30px "Noto Serif SC", "Songti SC", serif'
  ctx.fillText(`${MONTHS_CN[ev.month - 1]} · ${String(ev.month).padStart(2, '0')}`, cx, 228)
  ctx.fillStyle = 'rgba(214, 178, 114, 0.5)'
  ctx.fillRect(cx, 252, 330, 1)

  ctx.fillStyle = '#f1e6d2'
  ctx.font = '700 44px "Noto Serif SC", "Songti SC", serif'
  const titleLines = wrapText(ctx, ev.title, 360)
  let ty = 306
  for (const l of titleLines.slice(0, 2)) { ctx.fillText(l, cx, ty); ty += 54 }

  ctx.fillStyle = 'rgba(236, 220, 190, 0.9)'
  ctx.font = '400 26px "Noto Serif SC", "Songti SC", serif'
  const quoteLines = wrapText(ctx, `“${ev.quote}”`, 360)
  let qy = Math.max(ty + 18, 414)
  for (const l of quoteLines.slice(0, 4)) { ctx.fillText(l, cx, qy); qy += 38 }

  ctx.fillStyle = 'rgba(214, 178, 114, 0.8)'
  ctx.font = '400 20px "Noto Serif SC", "Songti SC", serif'
  ctx.fillText(`—— ${ev.commenter}${ev.commenterRole ? ' · ' + ev.commenterRole : ''}`, cx, qy + 8)

  // footer progress
  ctx.fillStyle = 'rgba(255, 240, 214, 0.12)'
  ctx.fillRect(64, H - 54, W - 128, 4)
  ctx.fillStyle = 'rgba(214, 178, 114, 0.9)'
  ctx.fillRect(64, H - 54, (W - 128) * ((i + 1) / total), 4)
  ctx.fillStyle = 'rgba(255, 240, 214, 0.45)'
  ctx.font = '400 16px "Noto Serif SC", "Songti SC", serif'
  ctx.fillText('每月，一件大事 · 人间月历', 64, H - 24)
}

export async function exportVolumeVideo({ group, secondsPerPage, onProgress, signal }: ExportOptions): Promise<{ blob: Blob; filename: string }> {
  if (typeof MediaRecorder === 'undefined') throw new Error('当前浏览器不支持视频录制，请使用最新版 Chrome / Edge')
  const events = group.events
  if (!events.length) throw new Error('这一卷还没有内容')
  if (document.fonts?.ready) await document.fonts.ready

  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建画布')

  // Make sure BGM is audible and routed to its MediaStream destination.
  try { await bgm.start() } catch { /* record silently if audio cannot start */ }
  const audioStream = (() => {
    try { return bgm.getStream() } catch { return null }
  })()

  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm'
  const canvasStream = canvas.captureStream(30)
  const tracks = [...canvasStream.getVideoTracks(), ...(audioStream ? audioStream.getAudioTracks() : [])]
  const stream = new MediaStream(tracks)
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data) }
  const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve() })

  // The first frame must exist before recording begins.
  try {
    const firstImg = await loadImage(assetUrl(events[0].image.src)).catch(() => null)
    drawPage(ctx, events[0], group, 0, events.length, firstImg)
  } catch { /* ignore */ }

  recorder.start(1000)
  const startedAt = performance.now()
  try {
    for (let i = 0; i < events.length; i++) {
      if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError')
      const ev = events[i]
      const img = await loadImage(assetUrl(ev.image.src)).catch(() => null)
      drawPage(ctx, ev, group, i, events.length, img)
      onProgress?.(i + 1, events.length)
      const target = startedAt + (i + 1) * secondsPerPage * 1000
      const wait = Math.max(80, target - performance.now())
      await sleep(wait, signal)
    }
    recorder.stop()
    await stopped
  } catch (err) {
    try { if (recorder.state !== 'inactive') recorder.stop() } catch { /* ignore */ }
    await stopped.catch(() => undefined)
    for (const t of canvasStream.getVideoTracks()) t.stop()
    throw err
  }
  for (const t of canvasStream.getVideoTracks()) t.stop()

  const blob = new Blob(chunks, { type: mime })
  if (!blob.size) throw new Error('录制结果为空，请重试')
  return { blob, filename: `人间月历-${group.title}-${group.start}-${group.end}.webm` }
}
