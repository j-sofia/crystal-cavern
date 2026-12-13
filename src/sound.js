// A slow harmonic bed, glassy struck notes and a shared stereo cave impulse.
// Each cave changes the tuning for both the music and the gems.
const themes = [
  [146.83, [0, 2, 4, 7, 9], [[0, 7, 16], [-3, 4, 12], [-5, 2, 9], [-7, 0, 9]]],
  [130.81, [0, 3, 5, 7, 10], [[0, 7, 15], [-4, 3, 10], [-5, 2, 10], [-2, 5, 12]]],
  [164.81, [0, 2, 4, 7, 11], [[0, 7, 14], [-5, 2, 11], [-3, 4, 11], [-1, 7, 14]]],
  [110.00, [0, 3, 5, 7, 10], [[0, 7, 15], [3, 10, 17], [-2, 5, 12], [-5, 2, 10]]],
  [196.00, [0, 2, 5, 7, 9], [[0, 7, 14], [-3, 4, 9], [-7, 0, 12], [-5, 0, 9]]],
  [123.47, [0, 2, 4, 7, 9], [[0, 4, 9], [-3, 4, 12], [-5, 2, 9], [-8, -1, 7]]],
  [155.56, [0, 2, 3, 7, 9], [[0, 7, 9], [-3, 4, 12], [-5, 0, 10], [-2, 5, 14]]],
  [103.83, [0, 3, 5, 7, 8], [[0, 5, 12], [-4, 3, 10], [-2, 5, 12], [-5, 0, 7]]],
  [174.61, [0, 2, 5, 7, 10], [[0, 7, 14], [-2, 5, 12], [-5, 2, 7], [0, 5, 10]]],
  [98.00, [0, 3, 5, 7, 10], [[0, 7, 15], [-2, 5, 10], [-4, 3, 12], [3, 10, 14]]],
]

const random = (a, b) => a + (b - a) * Math.random()
const transpose = (f, semitones) => f * 2 ** (semitones / 12)

export const volumeLabels = {
  master:'Master', vacuum:'Vacuum', mining:'Mining', pickups:'Gem pickups',
  movement:'Movement', music:'Music', ambience:'Cave ambience', rewards:'Rewards', menus:'Menus'
}
export function volumes(saved) {
  return Object.fromEntries(Object.keys(volumeLabels).map(id => {
    const n = saved?.[id]
    return [id, Number.isInteger(n) ? Math.max(0, Math.min(100, n)) : id === 'vacuum' ? 60 : 100]
  }))
}
const sounds = {
  swing:'mining', hit:'mining', break:'mining', shield:'mining', crack:'mining', critical:'mining',
  collect:'pickups', step:'movement', wall:'movement', jump:'movement', land:'movement',
  dash:'movement', slide:'movement', full:'rewards', sell:'rewards', upgrade:'rewards',
  unlock:'rewards', win:'rewards', resonance:'rewards', seal:'rewards', travel:'rewards'
}

export class Sound {
  constructor() {
    this.levels = volumes()
    this.muted = this.paused = false
    this.lastCollect = this.lastStep = this.lastBreak = this.lastHit = this.lastShield = -Infinity
    this.motorState = 0
    this.skid = 0
    this.setCave(0)
  }

  setCave(index) {
    if (index === this.cave) return
    this.setVacuum(false)
    this.setSlide(0)
    this.cave = index
    this.theme = themes[index] || themes[0]
    this.bar = this.nextBar = 0
  }

  unlock() {
    if (this.failed) return
    try {
      if (!this.ctx) this.init()
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {
      // Browsers without an available audio device can still run the game.
      this.failed = true
    }
  }

  init() {
    const ctx = this.ctx = new AudioContext()
    this.master = ctx.createGain()
    this.master.gain.value = 0
    // Individual sounds feed both the room and dry mix. Master controls
    // their combined output, including any echo already in the cave.
    this.channels = {master:ctx.createGain()}
    this.master.connect(this.channels.master).connect(ctx.destination)
    this.bus = ctx.createGain()
    this.bus.connect(this.master)
    for (const [id, level] of Object.entries(this.levels)) {
      if (id !== 'master') {
        this.channels[id] = ctx.createGain()
        this.channels[id].connect(this.bus)
      }
      this.channels[id].gain.value = level / 100
    }

    const rate = ctx.sampleRate
    this.noise = ctx.createBuffer(1, rate, rate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1)

    const ir = ctx.createBuffer(2, Math.floor(rate * 1.65), rate)
    for (let channel = 0; channel < 2; channel++) {
      const data = ir.getChannelData(channel)
      for (let i = Math.floor(rate * 0.032); i < data.length; i++) {
        data[i] = random(-1, 1) * (1 - i / data.length) ** 4
      }
    }
    const room = ctx.createConvolver()
    room.buffer = ir
    const damp = ctx.createBiquadFilter()
    damp.frequency.value = 3700
    const wet = ctx.createGain()
    wet.gain.value = 0.28
    this.bus.connect(damp).connect(room).connect(wet).connect(this.master)
    this.sync()
  }

  setVolumes(levels) {
    this.levels = levels
    if (!this.channels || this.failed) return
    for (const [id, level] of Object.entries(levels)) {
      this.channels[id].gain.setTargetAtTime(level / 100, this.ctx.currentTime, .012)
    }
  }

  preview(id) {
    if (this.muted || this.paused) return
    if (id === 'vacuum') {
      this.setVacuum(true)
      clearTimeout(this.previewTimer)
      this.previewTimer = setTimeout(() => this.setVacuum(false), 550)
    } else {
      const sample = {master:'click', menus:'click', movement:'jump', mining:'hit', pickups:'collect', rewards:'sell'}
      if (sample[id]) this.play(sample[id])
    }
  }

  setMuted(value) {
    this.muted = value
    if (value) this.setSlide(0)
    this.sync()
  }

  setPaused(value) {
    if (value) {
      this.setVacuum(false)
      this.setSlide(0)
    }
    this.paused = value
    this.sync()
  }

  // Only a boot on the floor scrapes. Speed and hop count never add a tone.
  setSlide(slide) {
    if (!this.ctx || this.failed) return
    const skid = this.muted || this.paused ? 0 : Math.round(slide * 32) / 32
    if (skid === this.skid) return
    this.skid = skid
    const ctx = this.ctx
    if (!this.grit) {
      const source = ctx.createBufferSource()
      source.buffer = this.noise
      source.loop = true
      const tone = ctx.createBiquadFilter()
      tone.type = 'bandpass'
      tone.frequency.value = 730
      tone.Q.value = 1.2
      this.grit = ctx.createGain()
      this.grit.gain.value = 0
      source.connect(tone).connect(this.grit).connect(this.channels.movement)
      source.start()
    }
    this.grit.gain.setTargetAtTime(skid * .085, ctx.currentTime, .022)
  }

  // Build one reusable motor. The low rotor and its higher partial ride on
  // filtered air noise, with a small periodic fluctuation in fan speed.
  createMotor() {
    const ctx = this.ctx
    const output = ctx.createGain()
    output.gain.value = 0
    output.connect(this.channels.vacuum)
    const oscillator = (shape, hz, volume) => {
      const source = ctx.createOscillator()
      const level = ctx.createGain()
      source.type = shape
      source.frequency.value = hz
      level.gain.value = volume
      source.connect(level).connect(output)
      source.start()
      return source
    }
    const rotor = oscillator('triangle', 56, .067)
    const whine = oscillator('sine', 108, .027)
    const air = ctx.createBufferSource()
    air.buffer = this.noise
    air.loop = true
    const inlet = ctx.createBiquadFilter()
    inlet.type = 'bandpass'
    inlet.frequency.value = 210
    inlet.Q.value = .78
    const hiss = ctx.createGain()
    hiss.gain.value = .294
    air.connect(inlet).connect(hiss).connect(output)
    air.start()
    const wobble = ctx.createOscillator()
    wobble.frequency.value = 3.3
    for (const [param, depth] of [[rotor.frequency, 2], [whine.frequency, 4], [inlet.frequency, 95]]) {
      const mod = ctx.createGain()
      mod.gain.value = depth
      wobble.connect(mod).connect(param)
    }
    wobble.start()
    this.motor = {volume: output.gain, rotor, whine, inlet, wobble}
  }

  setVacuum(active, boosted = false) {
    if (!active && this.previewTimer) {
      clearTimeout(this.previewTimer)
      this.previewTimer = null
    }
    const state = active && !this.paused ? (boosted ? 2 : 1) : 0
    if (!this.ctx || this.failed || state === this.motorState) return
    if (!this.motor) this.createMotor()
    this.motorState = state
    const {rotor, whine, inlet, volume, wobble} = this.motor
    const t = this.ctx.currentTime
    const glide = (param, target, span) => {
      param.cancelScheduledValues(t)
      param.setValueAtTime(param.value, t)
      param.linearRampToValueAtTime(target, t + span)
    }
    const speed = [56, 133, 182][state]
    glide(rotor.frequency, speed, .14)
    glide(whine.frequency, speed * 2.016, .18)
    glide(wobble.frequency, [2, 4, 6][state], .18)
    glide(inlet.frequency, [210, 870, 1400][state], .11)
    glide(volume, [0, .95, 1.14][state], state ? .075 : .16)
  }

  sync() {
    if (!this.master || this.failed) return
    const active = !this.muted && !this.paused
    const t = this.ctx.currentTime
    const gain = this.master.gain
    gain.cancelScheduledValues(t)
    gain.setValueAtTime(gain.value, t)
    gain.linearRampToValueAtTime(active ? 0.6 : 0, t + 0.017)
    clearInterval(this.timer)
    if (active) {
      this.music()
      this.timer = setInterval(() => this.music(), 500)
    }
  }

  pitch(degree) {
    const [root, scale] = this.theme
    return transpose(root, scale[degree % 5] + 12 * Math.floor(degree / 5))
  }

  // Pitch bends also sweep the center frequency of the filtered noise bursts.
  voice(t, f, duration, volume, type = 'sine', end = f, attack = 0.003) {
    const ctx = this.ctx
    const envelope = ctx.createGain()
    const gain = envelope.gain
    gain.setValueAtTime(0, t)
    gain.linearRampToValueAtTime(volume, t + attack)
    gain.exponentialRampToValueAtTime(0.00001, t + duration)
    envelope.connect(this.output)
    const noise = type === 'noise'
    const source = noise ? ctx.createBufferSource() : ctx.createOscillator()
    const tone = noise ? ctx.createBiquadFilter() : source
    if (noise) {
      source.buffer = this.noise
      source.loop = true
      source.connect(tone)
      tone.type = 'bandpass'
      tone.Q.value = 0.95
    } else {
      tone.type = type
    }
    tone.frequency.setValueAtTime(f, t)
    if (f !== end) tone.frequency.exponentialRampToValueAtTime(end, t + duration * 0.57)
    tone.connect(envelope)
    if (noise) source.start(t, Math.random())
    else source.start(t)
    source.stop(t + duration)
  }

  bell(t, f, duration, volume) {
    this.voice(t, f, duration, volume)
    this.voice(t, f * 2.012, duration * 0.58, volume * 0.31)
    this.voice(t, f * 3.94, duration * 0.21, volume * 0.14)
  }

  music() {
    const t = this.ctx.currentTime
    if (t < this.nextBar) return
    this.output = this.channels.music
    const [root, , chords] = this.theme
    const chord = chords[this.bar % chords.length]
    for (const offset of chord) {
      const f = transpose(root, offset)
      this.voice(t, f, 9.4, 0.037, 'sine', f, 2.45)
      this.voice(t, f * 0.996, 8.6, 0.022, 'sine', f * 1.001, 2.2)
    }
    // Let a pair of quiet, distant chimes surface between chord changes.
    if (this.bar % 3 !== 2) {
      const i = Math.floor(Math.random() * 3)
      this.bell(t + random(0.4, 1.3), transpose(root * 2, chord[i]), 3, 0.021)
      this.bell(t + random(2, 3.1), transpose(root * 2, chord[(i + 1) % 3]), 2.5, 0.014)
    }
    this.ambience(t + .25, root)
    this.bar++
    this.nextBar = t + 4.8
  }

  // A location-specific sound drifts in between bars, well below the tools.
  ambience(t, root) {
    this.output = this.channels.ambience
    const start = t + random(.13, .62)
    switch (this.cave) {
      case 0: // Water drops
        if (this.bar % 2) this.voice(start, 730, .25, .017, 'sine', 1280)
        break
      case 1: // An ember flares and spits
        this.voice(t, 280, 4.1, .077, 'noise', 520, 1.85)
        for (let i = 0; i < 5; i++)
          this.voice(start + random(.1, 1.37), 1950, .13, .049, 'noise', 670)
        break
      case 2: // A breathy two-note whistle
        if (this.bar % 2 === 0) {
          this.voice(start, root * 5, .81, .018, 'sine', root * 6, .18)
          this.voice(start + .33, root * 6, .66, .014, 'sine', root * 4, .14)
        }
        break
      case 3: // Shimmering, slightly detuned strings
        for (const ratio of [2, 2.012, 3, 3.018])
          this.voice(t, root * ratio, 5.5, .013, 'sine', root * ratio * .996, 2.1)
        break
      case 4: // Cool wind and a tinkle of falling ice
        this.voice(t, 930, 4.6, .064, 'noise', 1570, 1.84)
        for (const i of [0, 1, 2])
          this.bell(start + i * .16, this.pitch(14 - i), 1.7, .011)
        break
      case 5: // Bubbles rising
        for (let i = 0; i < 5; i++) {
          const f = random(250, 340) + 35*i
          this.voice(start + .13*i + .036*Math.random(), f, .21, .025, 'sine', f * 1.65)
        }
        break
      case 6: // The steady click of a clock's escapement
        for (let i = 0; i < 8; i++) {
          const f = i % 2 ? 821 : 658
          this.voice(t + .6*i, f, .145, .016, 'triangle', f * .84)
          this.voice(t + .6*i, 3800, .06, .047, 'noise', 2310)
        }
        break
      case 7: // Rolling thunder
        this.voice(start, 134, 4.6, .33, 'noise', 63, .49)
        this.voice(start + .81, 87, 3.2, .31, 'noise', 113, .79)
        break
      case 8: // A bell echoes into the ruins
        for (let i = 0; i < 4; i++)
          this.bell(start + .48*i, this.pitch(6 + this.bar % 4), 1.44, .037 * .58**i)
        break
      case 9: // A low double heartbeat
        for (const dt of [0, 1.6, 3.2]) {
          this.voice(t + dt, 91, .72, .072, 'sine', 46, .062)
          this.voice(t + dt + .26, 83, .51, .055, 'sine', 56, .06)
        }
        break
    }
  }

  play(event, amount = 1) {
    if (!this.ctx || this.failed || this.muted || this.paused || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    this.output = this.channels[sounds[event] || 'menus']
    const run = (steps, spacing, volume, length = 0.8) => {
      steps.forEach((step, i) => this.bell(t + i * spacing, this.pitch(step), length, volume))
    }
    switch (event) {
      case 'crack':
        this.voice(t, 156, .22, .24, 'triangle', 61)
        for (const dt of [0, .045, .104])
          this.voice(t + dt, random(1200, 3250), .165, .4, 'noise', 490)
        break
      case 'shield':
        if (t - this.lastShield < .24) return
        this.lastShield = t
        this.voice(t, 352, .24, .154, 'triangle', 172)
        this.voice(t, 940, .27, .08, 'sine', 685)
        this.voice(t, 2720, .082, .22, 'noise', 1710)
        break
      case 'seal':
        this.voice(t, 1550, 1.06, .201, 'noise', 4270, .23)
        run([4, 7, 9, 12, 14, 17], .118, .127, 1.61)
        for (const i of [5, 7, 10]) this.bell(t + .79, this.pitch(i), 2.01, .081)
        break
      case 'collect': {
        // Turn a burst of hundreds of pickups into a single rising run.
        const gap = t - this.lastCollect
        if (gap < 0.048) return
        if (gap > 0.31) this.streak = 0
        this.lastCollect = t
        const i = this.streak++
        const degree = i < 14 ? 6 + Math.floor(i * 0.7) : [16, 14, 15, 13][i % 4]
        const f = this.pitch(degree)
        this.voice(t, f * 0.86, 0.21, 0.103, 'sine', f * 1.09)
        this.voice(t, f * 2.01, 0.112, 0.032)
        this.voice(t, 4200, 0.05, 0.061, 'noise', 2100)
        break
      }
      case 'swing':
        this.voice(t+.035, 240, .24, .15, 'noise', 1400, .091)
        this.voice(t+.07, 119, .18, .057, 'sine', 52, .06)
        break
      case 'hit': {
        if (t - this.lastHit < 0.04) return
        this.lastHit = t
        const f = random(580, 660)
        const power = Math.min(1.25, Math.max(0.6, amount))
        this.voice(t, 188, 0.24, 0.34 * power, 'triangle', 54)
        this.voice(t, 3100, 0.18, 0.38 * power, 'noise', 430)
        this.bell(t, f, 0.38, 0.117)
        this.voice(t, f * 2.74, 0.27, 0.061)
        break
      }
      case 'break':
        // A chain reaction shares one impact, keeping its bass from clipping.
        if (t - this.lastBreak < 0.08) return
        this.lastBreak = t
        this.voice(t, 174, 0.65, 0.44, 'sine', 36)
        this.voice(t, 4300, 0.58, 0.55, 'noise', 380)
        for (let i = 0; i < 14; i++) {
          const f = this.pitch(8 + Math.floor(Math.random() * 10)) * random(0.985, 1.015)
          const at = t + 0.0024 * i * i
          this.voice(at, f, random(0.28, 0.72), 0.098 - i * 0.004)
          this.voice(at, f * 2.41, 0.12, 0.039)
        }
        break
      case 'step':
        if (t - this.lastStep < 0.14) return
        this.lastStep = t
        this.voice(t, random(320, 500), 0.19, 0.15, 'noise', 120)
        this.voice(t, random(135, 165), 0.12, 0.043, 'sine', 78)
        this.voice(t + 0.02, random(1200, 2600), 0.085, 0.052, 'noise')
        break
      case 'critical':
        this.voice(t, 285, .21, .26, 'triangle', 81)
        this.voice(t, 1960, .165, .34, 'noise', 420)
        this.bell(t+.015, this.pitch(11), .41, .16)
        this.bell(t+.053, this.pitch(13), .28, .068)
        break
      case 'jump':
        this.voice(t, 360, .14, .08, 'noise', 160)
        break
      case 'wall': {
        // A firm boot strike, two scattering stone chips and a rising rush of air.
        const pitch = random(.95, 1.05)
        this.voice(t, 258 * pitch, .22, .185, 'triangle', 79)
        this.voice(t, 1760, .135, .245, 'noise', 490)
        this.voice(t + .014, 3260 * pitch, .084, .153, 'noise', 1120)
        this.voice(t + .039, 2340 * pitch, .102, .119, 'noise', 780)
        this.voice(t + .023, 384, .34, .205, 'noise', 2840, .068)
        this.voice(t + .034, 298 * pitch, .245, .066, 'sine', 754 * pitch, .046)
        break
      }
      case 'land':
        this.lastStep = t
        this.voice(t, random(130, 149), .24, .137 * amount, 'sine', 48)
        this.voice(t, 710, .24, .22 * amount, 'noise', 170)
        this.voice(t + .026, random(1350, 2130), .12, .09 * amount, 'noise', 640)
        break
      case 'slide':
        this.lastStep = t
        this.voice(t, 177, .25, .087, 'triangle', 66, .013)
        this.voice(t, 1800, .38, .195, 'noise', 430, .023)
        this.voice(t + .062, 2650, .17, .082, 'noise', 1050)
        break
      case 'dash':
        this.voice(t, 430, 0.41, 0.34, 'noise', 3300, 0.05)
        this.voice(t, 246, 0.29, 0.175, 'sine', 55, 0.035)
        break
      case 'full':
        run([10, 13, 13], 0.108, 0.13, 0.52)
        break
      case 'sell':
        run([8, 10, 12, 13, 15], 0.065, 0.129)
        for (let i = 0; i < 7; i++) this.voice(t + i * 0.038, random(2200, 3700), 0.115, 0.039)
        break
      case 'upgrade':
        this.voice(t, 240, 0.3, 0.25, 'triangle', 76)
        run([5, 8, 10, 12, 13, 15], 0.085, 0.143, 1.2)
        break
      case 'unlock':
        this.voice(t, 460, 1.1, 0.16, 'noise', 2800, 0.3)
        run([0, 3, 5, 7, 8, 10, 12, 13], 0.092, 0.131, 1.7)
        break
      case 'travel':
        this.voice(t, 2250, 1.36, 0.21, 'noise', 115, 0.29)
        this.voice(t, this.pitch(0), 1.5, 0.19, 'sine', this.pitch(5), 0.31)
        break
      case 'resonance':
        this.voice(t, this.pitch(0) / 2, 2.4, 0.31, 'sine')
        run([3, 5, 8, 10, 13, 15, 18], 0.058, 0.104, 2.3)
        break
      case 'win':
        run([0, 3, 5, 8, 10, 8, 12, 13, 15], 0.169, 0.15, 2.5)
        for (const i of [0, 3, 7]) this.bell(t + 1.35, this.pitch(i), 4, 0.11)
        break
      case 'click':
        this.voice(t, 830, 0.105, 0.119, 'sine', 510)
        this.voice(t, 2400, 0.059, 0.088, 'noise')
        break
      case 'error':
        this.voice(t, 248, 0.25, 0.145, 'triangle', 174)
        this.voice(t + 0.11, 186, 0.29, 0.123, 'triangle', 116)
        break
    }
  }
}
