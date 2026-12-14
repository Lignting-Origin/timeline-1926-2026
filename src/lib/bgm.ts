/**
 * Background music — an original, procedurally generated pentatonic ambience.
 * No external audio files or third-party recordings are involved: every note is
 * synthesised live with the Web Audio API. The engine outlives screen changes
 * and also exposes a MediaStream so the video exporter can record it.
 */

type Listener = () => void

class BackgroundMusic {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private bus: GainNode | null = null
  private streamDest: MediaStreamAudioDestinationNode | null = null
  private timer: number | null = null
  private _playing = false
  private listeners = new Set<Listener>()
  private nextAt = 0
  private step = 0

  // C major pentatonic across two octaves — bright, calm, slightly folk-like.
  private readonly scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]
  // Short melodic cells; each step advances one cell position.
  private readonly phrases = [
    [0, 2, 3, 4, 3, 2, 4, 5],
    [1, 3, 4, 5, 4, 3, 2, 1],
    [2, 4, 5, 7, 5, 4, 3, 2],
    [0, 3, 5, 4, 3, 2, 1, 0],
  ]
  private readonly phraseGaps = [0.62, 0.58, 0.66, 0.6]

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  private notify() {
    for (const fn of this.listeners) fn()
  }

  isPlaying(): boolean {
    return this._playing
  }

  private ensure(): AudioContext {
    if (this.ctx) return this.ctx
    const Ctor: typeof AudioContext | undefined = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) throw new Error('当前浏览器不支持 Web Audio')
    const ctx = new Ctor()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.bus = ctx.createGain()
    this.bus.gain.value = 1
    this.bus.connect(this.master)
    this.master.connect(ctx.destination)
    this.streamDest = ctx.createMediaStreamDestination()
    this.master.connect(this.streamDest)
    // Soft low-pass for an acoustic, not-too-bright tone.
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 2400
    filter.Q.value = 0.4
    this.bus.disconnect()
    this.bus.connect(filter)
    filter.connect(this.master)
    // Gentle echo to give the plucks some air.
    const delay = ctx.createDelay(1)
    delay.delayTime.value = 0.36
    const feedback = ctx.createGain()
    feedback.gain.value = 0.22
    const wet = ctx.createGain()
    wet.gain.value = 0.3
    filter.connect(delay)
    delay.connect(feedback)
    feedback.connect(delay)
    delay.connect(wet)
    wet.connect(this.master)
    return ctx
  }

  async start(): Promise<void> {
    if (this._playing) return
    const ctx = this.ensure()
    if (ctx.state === 'suspended') await ctx.resume()
    this._playing = true
    const now = ctx.currentTime
    this.nextAt = now + 0.12
    this.step = 0
    this.master!.gain.cancelScheduledValues(now)
    this.master!.gain.setValueAtTime(Math.max(0.0001, this.master!.gain.value), now)
    this.master!.gain.linearRampToValueAtTime(0.26, now + 1.2)
    this.timer = window.setInterval(this.tick, 140)
    this.tick()
    this.notify()
  }

  stop(): void {
    if (!this._playing) return
    this._playing = false
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime
      this.master.gain.cancelScheduledValues(now)
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now)
      this.master.gain.linearRampToValueAtTime(0.0001, now + 0.4)
    }
    this.notify()
  }

  toggle(): void {
    if (this._playing) this.stop()
    else void this.start().catch(() => undefined)
  }

  /** Audio stream for the video exporter (kept alive between calls). */
  getStream(): MediaStream {
    const ctx = this.ensure()
    if (ctx.state === 'suspended') void ctx.resume()
    return this.streamDest!.stream
  }

  private tick = () => {
    if (!this._playing || !this.ctx || !this.bus) return
    const ctx = this.ctx
    const horizon = ctx.currentTime + 0.7
    let safety = 0
    while (this.nextAt < horizon && safety < 4) {
      const phrase = this.phrases[Math.floor(this.step / 8) % this.phrases.length]
      const idxInPhrase = this.step % 8
      const noteIndex = phrase[idxInPhrase]
      const freq = this.scale[noteIndex] * (Math.floor(this.step / 32) % 2 === 0 ? 1 : 0.5)
      this.pluck(freq, this.nextAt, 1.6, 0.055 + (idxInPhrase % 3 === 0 ? 0.02 : 0))
      if (this.step % 8 === 0) {
        const bass = [130.81, 146.83, 164.81, 196.0][Math.floor(this.step / 8) % 4]
        this.pad(bass, this.nextAt, 3.4, 0.045)
      }
      if (this.step % 8 === 4) this.pluck(freq * 1.5, this.nextAt + 0.02, 1.2, 0.02)
      this.nextAt += this.phraseGaps[Math.floor(this.step / 8) % this.phraseGaps.length]
      this.step += 1
      safety += 1
    }
  }

  private pluck(freq: number, time: number, duration: number, peak: number) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    osc.type = 'triangle'
    osc.frequency.value = freq
    filter.type = 'lowpass'
    filter.frequency.value = 3200
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.bus!)
    osc.start(time)
    osc.stop(time + duration + 0.1)
  }

  private pad(freq: number, time: number, duration: number, peak: number) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.linearRampToValueAtTime(peak, time + 0.8)
    gain.gain.linearRampToValueAtTime(0.0001, time + duration)
    osc.connect(gain)
    gain.connect(this.bus!)
    osc.start(time)
    osc.stop(time + duration + 0.15)
  }
}

export const bgm = new BackgroundMusic()
