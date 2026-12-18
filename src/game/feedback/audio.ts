// Synthesised sound (no audio files): ceramic ticks, a lock clack with a brass chime, a win chord.
type Cue = 'slide' | 'lock' | 'win' | 'invalid' | 'select' | 'coin' | 'stuck' | 'star' | 'tap'

export class Sound {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private enabled = true
  /** Silence asked for by the portal's settings and by a running ad, kept apart so one never clears the other. */
  private portalMuted = false
  private adMuted = false

  setEnabled(on: boolean): void {
    this.enabled = on
    this.apply()
  }

  /** The portal asks for silence (its mute setting). */
  setPortalMute(muted: boolean): void {
    this.portalMuted = muted
    this.apply()
  }

  /** An ad is playing. */
  setAdMute(muted: boolean): void {
    this.adMuted = muted
    this.apply()
  }

  /** Nothing is heard: sound is off in the settings, the portal muted the game or an ad is playing. */
  get silent(): boolean {
    return !this.enabled || this.portalMuted || this.adMuted
  }

  /** iOS needs the context created or resumed inside a user gesture. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      this.ctx = new Ctor()
      this.master = this.ctx.createGain()
      this.master.connect(this.ctx.destination)
      this.apply()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  private apply(): void {
    if (this.master) this.master.gain.value = this.silent ? 0 : 0.6
  }

  private tone(freq: number, at: number, dur: number, type: OscillatorType, peak: number, glide?: number): void {
    const { ctx, master } = this
    if (!ctx || !master) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, at)
    if (glide) osc.frequency.exponentialRampToValueAtTime(glide, at + dur)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    osc.connect(gain).connect(master)
    osc.start(at)
    osc.stop(at + dur + 0.02)
  }

  private noise(at: number, dur: number, peak: number, freq: number): void {
    const { ctx, master } = this
    if (!ctx || !master) return
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 1.4
    const gain = ctx.createGain()
    gain.gain.value = peak
    src.connect(filter).connect(gain).connect(master)
    src.start(at)
  }

  play(cue: Cue, variant = 0): void {
    const { ctx } = this
    if (!ctx || this.silent) return
    const t = ctx.currentTime + 0.005
    switch (cue) {
      case 'tap':
        this.tone(900, t, 0.04, 'sine', 0.08)
        break
      case 'slide':
        this.noise(t, 0.05, 0.5, 2400 + variant * 140)
        this.tone(1300 + variant * 60, t, 0.035, 'triangle', 0.06)
        break
      case 'select':
        this.tone(660, t, 0.07, 'sine', 0.1)
        break
      case 'invalid':
        this.tone(140, t, 0.12, 'sine', 0.25, 90)
        break
      case 'lock':
        this.noise(t, 0.09, 0.9, 900)
        this.tone(180, t, 0.16, 'sine', 0.45, 110)
        this.tone(1318, t + 0.05, 0.6, 'sine', 0.16)
        this.tone(1976, t + 0.05, 0.45, 'sine', 0.07)
        break
      case 'win':
        ;[523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * 0.09, 0.7, 'sine', 0.14))
        break
      case 'star':
        this.tone(880 + variant * 220, t, 0.25, 'sine', 0.14)
        break
      case 'coin':
        this.tone(1568, t, 0.08, 'square', 0.03)
        this.tone(2093, t + 0.06, 0.12, 'square', 0.03)
        break
      case 'stuck':
        this.tone(330, t, 0.22, 'sine', 0.12)
        this.tone(247, t + 0.16, 0.3, 'sine', 0.12)
        break
    }
  }
}

export class Haptics {
  enabled = true

  buzz(pattern: number | number[]): void {
    if (!this.enabled || typeof navigator.vibrate !== 'function') return
    navigator.vibrate(pattern)
  }
}
