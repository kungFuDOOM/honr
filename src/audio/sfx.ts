export type SfxName =
  | 'swing'
  | 'hit'
  | 'heavy'
  | 'block'
  | 'parry'
  | 'break'
  | 'dodge'
  | 'feint'
  | 'ko'
  | 'exec'
  | 'ui'

export class Sfx {
  private ctx: AudioContext | null = null
  private noise: AudioBuffer | null = null

  resume(): void {
    const Ctx = window.AudioContext
    if (!Ctx) return
    if (!this.ctx) {
      try {
        this.ctx = new Ctx()
      } catch {
        this.ctx = null
        return
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  play(name: SfxName): void {
    this.resume()
    const ctx = this.ctx
    if (!ctx || ctx.state === 'closed') return
    switch (name) {
      case 'swing':
        this.noiseBurst(ctx, 0.12, 1400, 420, 0.05, 'bandpass')
        break
      case 'hit':
        this.tone(ctx, 140, 90, 'sine', 0.08, 0.04)
        this.noiseBurst(ctx, 0.08, 900, 200, 0.06, 'lowpass')
        break
      case 'heavy':
        this.tone(ctx, 90, 70, 'sine', 0.1, 0.08)
        this.noiseBurst(ctx, 0.14, 500, 120, 0.08, 'lowpass')
        break
      case 'block':
        this.tone(ctx, 520, 420, 'square', 0.04, 0.07)
        this.tone(ctx, 880, 640, 'triangle', 0.03, 0.05)
        break
      case 'parry':
        this.tone(ctx, 740, 1180, 'square', 0.045, 0.12)
        this.tone(ctx, 1320, 880, 'triangle', 0.03, 0.1)
        break
      case 'break':
        this.noiseBurst(ctx, 0.2, 240, 80, 0.09, 'lowpass')
        this.tone(ctx, 70, 46, 'sine', 0.1, 0.16)
        break
      case 'dodge':
        this.noiseBurst(ctx, 0.1, 1800, 700, 0.04, 'bandpass')
        break
      case 'feint':
        this.noiseBurst(ctx, 0.07, 1600, 500, 0.035, 'bandpass')
        break
      case 'ko':
        this.tone(ctx, 220, 90, 'sine', 0.08, 0.28)
        break
      case 'exec':
        this.tone(ctx, 180, 70, 'triangle', 0.07, 0.45)
        this.tone(ctx, 90, 60, 'sine', 0.06, 0.5)
        break
      case 'ui':
        this.tone(ctx, 660, 880, 'sine', 0.03, 0.05)
        break
      default: {
        const leftover: never = name
        void leftover
      }
    }
  }

  private tone(ctx: AudioContext, from: number, to: number, type: OscillatorType, gain: number, dur: number): void {
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(from, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), ctx.currentTime + dur)
    amp.gain.setValueAtTime(gain, ctx.currentTime)
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur)
    osc.connect(amp)
    amp.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + dur + 0.02)
  }

  private noiseBurst(
    ctx: AudioContext,
    dur: number,
    fromHz: number,
    toHz: number,
    gain: number,
    filterType: BiquadFilterType,
  ): void {
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = filterType
    filter.frequency.setValueAtTime(fromHz, ctx.currentTime)
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, toHz), ctx.currentTime + dur)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(gain, ctx.currentTime)
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur)
    src.connect(filter)
    filter.connect(amp)
    amp.connect(ctx.destination)
    src.start()
    src.stop(ctx.currentTime + dur + 0.02)
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.35), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
    this.noise = buffer
    return buffer
  }
}
