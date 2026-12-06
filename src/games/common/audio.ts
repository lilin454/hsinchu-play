/** Tiny procedural audio engine (Web Audio). All sounds are synthesised – no audio files required. */
type OscType = OscillatorType

class AudioEngine {
  private ctx?: AudioContext
  private master?: GainNode
  private noiseBuf?: AudioBuffer
  enabled = true
  volume = 0.7
  private engine?: { osc: OscillatorNode; osc2: OscillatorNode; gain: GainNode; filter: BiquadFilterNode }
  private wind?: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode }
  private sizzle?: { src: AudioBufferSourceNode; gain: GainNode }

  /** must be called from a user gesture */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.enabled ? this.volume : 0
      this.master.connect(this.ctx.destination)
      const len = this.ctx.sampleRate * 2
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const d = this.noiseBuf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  configure(enabled: boolean, volume: number) {
    this.enabled = enabled
    this.volume = volume
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(enabled ? volume : 0, this.ctx.currentTime, 0.03)
  }

  private ok() {
    return !!this.ctx && !!this.master && this.enabled
  }

  tone(freq: number, dur: number, type: OscType = 'sine', vol = 0.2, slideTo?: number, delay = 0) {
    if (!this.ok()) return
    const c = this.ctx!
    const t0 = c.currentTime + delay
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t0)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    o.connect(g).connect(this.master!)
    o.start(t0)
    o.stop(t0 + dur + 0.05)
  }

  noise(dur: number, vol = 0.2, freq = 1200, type: BiquadFilterType = 'lowpass', delay = 0) {
    if (!this.ok()) return
    const c = this.ctx!
    const t0 = c.currentTime + delay
    const s = c.createBufferSource()
    s.buffer = this.noiseBuf!
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = c.createGain()
    g.gain.setValueAtTime(vol, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    s.connect(f).connect(g).connect(this.master!)
    s.start(t0)
    s.stop(t0 + dur + 0.05)
  }

  // ---- continuous loops
  startEngine() {
    if (!this.ok() || this.engine) return
    const c = this.ctx!
    const osc = c.createOscillator()
    const osc2 = c.createOscillator()
    osc.type = 'sawtooth'
    osc2.type = 'square'
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 500
    const gain = c.createGain()
    gain.gain.value = 0.0001
    osc.connect(filter)
    osc2.connect(filter)
    filter.connect(gain).connect(this.master!)
    osc.start()
    osc2.start()
    this.engine = { osc, osc2, gain, filter }
  }
  setEngine(speed01: number, load = 0.5) {
    if (!this.engine || !this.ctx) return
    const t = this.ctx.currentTime
    const f = 55 + speed01 * 130
    this.engine.osc.frequency.setTargetAtTime(f, t, 0.05)
    this.engine.osc2.frequency.setTargetAtTime(f * 1.5, t, 0.05)
    this.engine.filter.frequency.setTargetAtTime(300 + speed01 * 900 + load * 300, t, 0.05)
    this.engine.gain.gain.setTargetAtTime(0.025 + 0.05 * (0.3 + load), t, 0.08)
  }
  stopEngine() {
    if (!this.engine) return
    try {
      this.engine.osc.stop()
      this.engine.osc2.stop()
    } catch {
      /* already stopped */
    }
    this.engine = undefined
  }

  startWind() {
    if (!this.ok() || this.wind) return
    const c = this.ctx!
    const src = c.createBufferSource()
    src.buffer = this.noiseBuf!
    src.loop = true
    const filter = c.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 500
    filter.Q.value = 0.7
    const gain = c.createGain()
    gain.gain.value = 0.0001
    src.connect(filter).connect(gain).connect(this.master!)
    src.start()
    this.wind = { src, gain, filter }
  }
  setWind(level01: number) {
    if (!this.wind || !this.ctx) return
    const t = this.ctx.currentTime
    this.wind.gain.gain.setTargetAtTime(0.01 + level01 * 0.16, t, 0.15)
    this.wind.filter.frequency.setTargetAtTime(300 + level01 * 900, t, 0.15)
  }
  stopWind() {
    if (!this.wind) return
    try {
      this.wind.src.stop()
    } catch {
      /* already stopped */
    }
    this.wind = undefined
  }

  startSizzle() {
    if (!this.ok() || this.sizzle) return
    const c = this.ctx!
    const src = c.createBufferSource()
    src.buffer = this.noiseBuf!
    src.loop = true
    const f = c.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = 3500
    const gain = c.createGain()
    gain.gain.value = 0.0001
    src.connect(f).connect(gain).connect(this.master!)
    src.start()
    this.sizzle = { src, gain }
  }
  setSizzle(level01: number) {
    if (!this.sizzle || !this.ctx) return
    this.sizzle.gain.gain.setTargetAtTime(level01 * 0.08, this.ctx.currentTime, 0.1)
  }
  stopSizzle() {
    if (!this.sizzle) return
    try {
      this.sizzle.src.stop()
    } catch {
      /* already stopped */
    }
    this.sizzle = undefined
  }

  stopAllLoops() {
    this.stopEngine()
    this.stopWind()
    this.stopSizzle()
  }

  // ---- one shots
  click() {
    this.tone(660, 0.07, 'triangle', 0.12)
  }
  jump() {
    this.tone(260, 0.18, 'sine', 0.2, 620)
  }
  bounce(strength = 1) {
    this.tone(180 + 80 * strength, 0.2, 'sine', 0.22, 70)
    this.noise(0.05, 0.05 * strength, 600)
  }
  crash(strength = 1) {
    this.noise(0.28, 0.25 * Math.min(1.5, strength), 700)
    this.tone(90, 0.2, 'square', 0.15 * Math.min(1.5, strength), 40)
  }
  coin() {
    this.tone(880, 0.09, 'square', 0.12)
    this.tone(1320, 0.14, 'square', 0.12, undefined, 0.08)
  }
  ding() {
    this.tone(1046, 0.25, 'sine', 0.2)
    this.tone(1568, 0.35, 'sine', 0.14, undefined, 0.07)
  }
  arrive() {
    this.tone(523, 0.12, 'triangle', 0.2)
    this.tone(659, 0.12, 'triangle', 0.2, undefined, 0.11)
    this.tone(784, 0.22, 'triangle', 0.2, undefined, 0.22)
  }
  board() {
    this.tone(700, 0.08, 'sine', 0.18)
    this.tone(700, 0.08, 'sine', 0.18, undefined, 0.14)
  }
  horn() {
    this.tone(330, 0.3, 'sawtooth', 0.12)
    this.tone(415, 0.3, 'sawtooth', 0.1)
  }
  win() {
    ;[523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.22, undefined, i * 0.12))
  }
  lose() {
    ;[392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.12, undefined, i * 0.18))
  }
  chop() {
    this.noise(0.06, 0.25, 1800, 'bandpass')
    this.tone(150, 0.06, 'square', 0.1)
  }
  splash() {
    this.noise(0.5, 0.25, 1800, 'lowpass')
  }
  whoosh() {
    this.noise(0.35, 0.15, 900, 'bandpass')
  }
  tick() {
    this.tone(1200, 0.03, 'square', 0.06)
  }
  pour() {
    this.noise(0.12, 0.08, 2500, 'bandpass')
  }
  bell() {
    this.tone(1318, 0.5, 'sine', 0.2)
    this.tone(1975, 0.5, 'sine', 0.1)
  }
  wrong() {
    this.tone(180, 0.25, 'sawtooth', 0.14, 120)
  }
}

export const audio = new AudioEngine()
