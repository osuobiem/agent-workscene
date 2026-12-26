// Quiet sounds, all made here with Web Audio: a bed that runs softly under everything and short
// sounds for what happens. A theme brings its own set (SETS below).
//
// A browser lets a page make sound only after a click or key. So `state` tells the truth:
//   'off'      not wanted
//   'waiting'  wanted, but the browser has not allowed it yet
//   'on'       the audio is really running

const LOUD = 0.9
const now = () => audio.currentTime

let audio = null
let nodes = null
let bed = null
let wanted = false
let volume = 0.6
let hidden = false
let running = false // the shared machine
let theme = 'factory'
let tell = () => {}
let ticker = 0
let starting = false
let nextBeat = 0
const lastAt = {}
let queue = []

/* ── What sounds are made of ── */

function noiseBuffer(seconds, brown) {
  const b = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate)
  const d = b.getChannelData(0)
  let v = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    v = brown ? (v + 0.03 * w) / 1.03 : w
    d[i] = brown ? v * 4 : w
  }
  // The end runs into the start, so the loop has no click
  const seam = Math.min(4000, d.length >> 2)
  for (let i = 0; i < seam; i++) d[d.length - seam + i] = (d[d.length - seam + i] * (seam - i) + d[i] * i) / seam
  return b
}

function build() {
  const master = audio.createGain()
  const squeeze = audio.createDynamicsCompressor()
  const soft = audio.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.value = 7200
  master.gain.value = 0
  squeeze.threshold.value = -16
  squeeze.ratio.value = 5
  squeeze.connect(soft).connect(master).connect(audio.destination)
  // A small warm room
  const room = audio.createConvolver()
  const tail = audio.createBuffer(2, audio.sampleRate * 1.1, audio.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = tail.getChannelData(c)
    let v = 0
    for (let i = 0; i < d.length; i++) {
      v += ((Math.random() * 2 - 1) * (1 - i / d.length) ** 3 - v) * 0.35
      d[i] = v
    }
  }
  room.buffer = tail
  const wet = audio.createGain()
  wet.gain.value = 0.35
  room.connect(wet).connect(squeeze)
  nodes = { master, dry: squeeze, room, white: noiseBuffer(1.5, false), brown: noiseBuffer(5, true) }
}

function out(gain, far = 0.5) {
  gain.connect(nodes.dry)
  const send = audio.createGain()
  send.gain.value = far
  gain.connect(send).connect(nodes.room)
}

/** Rises at once, dies away. */
function envelope(at, vol, length, attack = 0.006) {
  const g = audio.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.linearRampToValueAtTime(vol, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  return g
}

/** A soft mallet on wood: a pure tone and a short bright knock. */
function mallet(freq, wait = 0, vol = 0.16, length = 0.9) {
  const at = now() + wait
  for (const [f, v, l] of [[freq, vol, length], [freq * 2, vol * 0.16, length * 0.5], [freq * 3.95, vol * 0.14, 0.09]]) {
    const o = audio.createOscillator()
    o.frequency.value = f
    const g = envelope(at, v, l)
    o.connect(g)
    out(g, 0.7)
    o.start(at)
    o.stop(at + l + 0.05)
  }
}

/** A low, round bump: a box put down, a press far away. */
function thump(wait, vol, from = 170, to = 85, length = 0.2, far = 0.5) {
  const at = now() + wait
  const o = audio.createOscillator()
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + length)
  const g = envelope(at, vol, length)
  o.connect(g)
  out(g, far)
  o.start(at)
  o.stop(at + length + 0.05)
}

/** Air: noise through a band that can move. */
function air(wait, vol, from, to, length, { attack = 0.01, q = 1.1, far = 0.4 } = {}) {
  const at = now() + wait
  const s = audio.createBufferSource()
  s.buffer = nodes.white
  s.loop = true
  const f = audio.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(from, at)
  f.frequency.exponentialRampToValueAtTime(to, at + length)
  const g = envelope(at, vol, length, attack)
  s.connect(f).connect(g)
  out(g, far)
  s.start(at, Math.random())
  s.stop(at + length + 0.05)
}

/** A steady sound that can be faded; for beds. */
function steady(source, filter, level) {
  const g = audio.createGain()
  g.gain.value = 0
  source.connect(filter).connect(g)
  out(g, 0.15)
  source.start()
  return { to: (on, time = 1.5) => g.gain.setTargetAtTime(on ? level : 0, now(), time / 3), stop: () => { source.stop(); g.disconnect() } }
}

function band(type, frequency, q = 0.7) {
  const f = audio.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  f.Q.value = q
  return f
}

function loop(buffer) {
  const s = audio.createBufferSource()
  s.buffer = buffer
  s.loop = true
  return s
}

function tone(type, freq) {
  const o = audio.createOscillator()
  o.type = type
  o.frequency.value = freq
  return o
}

/* ── One set for each theme ── */

const SETS = {
  factory: {
    bed() {
      const parts = [
        steady(loop(nodes.brown), band('lowpass', 420), 0.085), // the air of a large hall
        steady(tone('triangle', 110), band('lowpass', 300), 0.02), // a motor somewhere, two strings of it
        steady(tone('triangle', 165.6), band('lowpass', 330), 0.011),
      ]
      const fire = steady(loop(nodes.brown), band('bandpass', 260, 0.5), 0.15)
      return {
        on: () => parts.forEach((p) => p.to(true, 2.5)),
        machine: (on) => fire.to(on, on ? 2 : 3),
        stop: () => [...parts, fire].forEach((p) => p.stop()),
      }
    },
    // A press far away: down, up, a breath of steam now and then
    every: 2.6,
    beat(n, wait) {
      thump(wait, 0.05, 150, 92, 0.22, 1)
      thump(wait + 0.42, 0.026, 210, 150, 0.12, 1)
      if (n % 4 === 3) air(wait + 0.9, 0.008, 2600, 1500, 0.5, { attack: 0.08, far: 1 })
      if (running && n % 2) for (let i = 0; i < 3; i++) air(wait + Math.random() * 2, 0.02, 1500 + Math.random() * 1500, 900, 0.03, { q: 3 })
    },
    hello: () => { mallet(523.25, 0, 0.17); mallet(783.99, 0.13, 0.17, 1.1) },
    arrived: () => { mallet(392, 0, 0.13, 0.4); mallet(523.25, 0.1, 0.13, 0.4); mallet(659.25, 0.2, 0.12, 0.8) },
    // The torch: two dabs of soft fizz
    writing: () => { air(0, 0.12, 3000, 3800, 0.22, { attack: 0.03, q: 0.8 }); air(0.32, 0.1, 3300, 2800, 0.3, { attack: 0.03, q: 0.8 }) },
    // The gauge: ticks and a small ting
    testing: () => { for (const t of [0, 0.11, 0.22]) air(t, 0.09, 2100, 1700, 0.025, { q: 4 }); mallet(1174.66, 0.38, 0.07, 0.7) },
    machineOn: () => { air(0, 0.07, 180, 900, 1.1, { attack: 0.6 }); thump(0.05, 0.13, 130, 75, 0.35); mallet(261.63, 0.55, 0.08, 1.2); mallet(392, 0.7, 0.07, 1.3) },
    machineOff: () => { air(0, 0.045, 1800, 400, 1.2, { attack: 0.05 }); mallet(392, 0.1, 0.06, 0.9); mallet(261.63, 0.28, 0.07, 1.3) },
    delivered: () => { thump(0, 0.17, 190, 90, 0.2); for (const [f, v] of [[1318.5, 0.1], [1975.5, 0.06]]) { mallet(f, 0.2, v, 1.1); mallet(f, 0.34, v, 1.3) } },
    finished: () => [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5].forEach((f, i) => mallet(f, [0, 0.11, 0.22, 0.38, 0.49, 0.62][i], 0.12 + i * 0.008, 0.5 + i * 0.15)),
    // What the hands at the furnace do
    coal: () => { air(0, 0.05, 900, 2400, 0.16, { attack: 0.04, q: 0.8 }); for (let i = 0; i < 4; i++) thump(0.18 + i * 0.045 + Math.random() * 0.02, 0.05, 260 - i * 25, 120, 0.07); air(0.24, 0.07, 240, 620, 0.7, { attack: 0.12 }) },
    hatch: () => { mallet(311, 0, 0.05, 0.35); thump(0.03, 0.09, 210, 120, 0.12) },
    pump: () => { air(0, 0.05, 420, 760, 0.42, { attack: 0.16, q: 0.9 }) },
    hiss: () => { air(0, 0.05, 4200, 2200, 1.1, { attack: 0.03, q: 0.6 }) },
    // A question, not an alarm
    stuck: () => { mallet(329.63, 0, 0.16, 0.6); mallet(261.63, 0.24, 0.16, 1) },
  },
  office: {
    bed() {
      const parts = [
        steady(loop(nodes.brown), band('lowpass', 520), 0.05), // the air conditioning
        steady(tone('triangle', 196), band('lowpass', 420), 0.006),
      ]
      const fans = [steady(loop(nodes.white), band('bandpass', 620, 1.6), 0.012), steady(tone('triangle', 147), band('lowpass', 420), 0.014)]
      return {
        on: () => parts.forEach((p) => p.to(true, 2.5)),
        machine: (on) => fans.forEach((p) => p.to(on, on ? 1.5 : 2.5)),
        stop: () => [...parts, ...fans].forEach((p) => p.stop()),
      }
    },
    // Somebody types far away; now and then a telephone in another room
    every: 3.4,
    beat(n, wait) {
      for (let i = 0, t = 0; i < 5 + Math.random() * 5; i++, t += 0.08 + Math.random() * 0.12) air(wait + t, 0.018, 2600 + Math.random() * 900, 1800, 0.022, { q: 3, far: 1 })
      if (n % 9 === 5) for (const t of [0, 0.5]) for (let i = 0; i < 5; i++) mallet(i % 2 ? 1046 : 1318, wait + 0.8 + t + i * 0.05, 0.009, 0.1)
      if (running && n % 2) for (let i = 0; i < 3; i++) air(wait + 0.4 + i * 0.5, 0.016, 700, 1500, 0.3, { attack: 0.1 })
    },
    hello: () => { mallet(587.33, 0, 0.17); mallet(880, 0.13, 0.17, 1.1) },
    // The lift
    arrived: () => { mallet(784, 0, 0.12, 1); mallet(659.25, 0.28, 0.12, 1.2) },
    writing: () => { for (let i = 0, t = 0; i < 7; i++, t += 0.07 + Math.random() * 0.06) { air(t, 0.1, 2500 + Math.random() * 800, 1700, 0.024, { q: 3 }); thump(t, 0.02, 420, 260, 0.04) } mallet(1568, 0.75, 0.035, 0.5) },
    testing: () => { thump(0, 0.05, 240, 160, 0.08); thump(0.42, 0.18, 190, 80, 0.14); air(0.42, 0.05, 900, 500, 0.06) },
    machineOn: () => { mallet(440, 0, 0.07, 0.3); mallet(660, 0.12, 0.07, 0.3); mallet(880, 0.24, 0.08, 0.7); air(0.2, 0.04, 260, 900, 1.2, { attack: 0.7 }) },
    machineOff: () => { mallet(660, 0, 0.06, 0.4); mallet(440, 0.16, 0.06, 0.8); air(0, 0.03, 900, 240, 1.2, { attack: 0.05 }) },
    delivered: () => { air(0, 0.06, 900, 2400, 0.25, { attack: 0.08 }); thump(0.24, 0.12, 180, 95, 0.14); mallet(1046.5, 0.34, 0.1, 0.9); mallet(1318.5, 0.46, 0.1, 1.2) },
    finished: () => [587.33, 739.99, 880, 739.99, 880, 1174.66].forEach((f, i) => mallet(f, [0, 0.11, 0.22, 0.38, 0.49, 0.62][i], 0.12 + i * 0.008, 0.5 + i * 0.15)),
    stuck: () => { mallet(369.99, 0, 0.14, 0.35); mallet(349.23, 0.2, 0.14, 0.35); mallet(329.63, 0.4, 0.15, 1.1) },
    // The hands at the copier
    paper: () => { air(0, 0.08, 1400, 3600, 0.16, { attack: 0.04 }); thump(0.14, 0.06, 200, 120, 0.1) },
    clack: () => { thump(0, 0.1, 320, 170, 0.07); air(0, 0.05, 1800, 1200, 0.03, { q: 3 }) },
    scan: () => { mallet(988, 0, 0.05, 0.2); air(0.1, 0.045, 320, 1500, 0.9, { attack: 0.3, q: 2.4 }); air(1, 0.04, 1500, 380, 0.8, { attack: 0.1, q: 2.4 }) },
    tug: () => { air(0, 0.06, 500, 1500, 0.3, { attack: 0.15, q: 2 }) },
    pop: () => { thump(0, 0.16, 240, 620, 0.09); mallet(1046.5, 0.12, 0.09, 0.6); mallet(1318.5, 0.2, 0.08, 0.8) },
    kick: () => { thump(0, 0.24, 160, 62, 0.22); for (let i = 0; i < 4; i++) air(0.08 + i * 0.07, 0.06, 2200 - i * 300, 1400, 0.04, { q: 4 }) },
    rattle: () => { for (let i = 0; i < 4; i++) air(i * 0.07, 0.06, 1500, 1100, 0.04, { q: 2 }) },
    puff: () => { air(0, 0.08, 600, 220, 0.5, { attack: 0.02 }) },
    tap: () => { thump(0, 0.07, 280, 190, 0.05) },
  },
  kitchen: {
    bed() {
      const parts = [steady(loop(nodes.brown), band('lowpass', 600), 0.045), steady(loop(nodes.white), band('bandpass', 5200, 0.7), 0.0035)] // the hood, and something that fries
      const fire = [steady(loop(nodes.brown), band('bandpass', 300, 0.5), 0.12), steady(loop(nodes.white), band('bandpass', 4300, 0.6), 0.006)]
      return {
        on: () => parts.forEach((p) => p.to(true, 2.5)),
        machine: (on) => fire.forEach((p) => p.to(on, on ? 1.5 : 2.5)),
        stop: () => [...parts, ...fire].forEach((p) => p.stop()),
      }
    },
    // It bubbles; now and then a pan rings somewhere
    every: 2.2,
    beat(n, wait) {
      for (let i = 0; i < 3 + Math.random() * 3; i++) thump(wait + Math.random() * 1.8, 0.02, 260 + Math.random() * 120, 620, 0.06, 0.6)
      if (n % 7 === 4) { mallet(1480, wait + 0.7, 0.012, 0.7); mallet(2217, wait + 0.72, 0.007, 0.5) }
    },
    hello: () => { mallet(659.25, 0, 0.17); mallet(987.77, 0.13, 0.17, 1.1) },
    // The bell on the door
    arrived: () => { for (const [t, f] of [[0, 1568], [0.09, 1975.5], [0.2, 1568]]) mallet(f, t, 0.07, 0.6) },
    writing: () => { for (let i = 0; i < 7; i++) { thump(i * 0.1, 0.09, 420, 250, 0.045); air(i * 0.1, 0.04, 1900, 1300, 0.02, { q: 3 }) } },
    testing: () => { mallet(1244.5, 0, 0.05, 0.4); thump(0.3, 0.05, 330, 520, 0.09); mallet(783.99, 0.5, 0.08, 0.35); mallet(1046.5, 0.64, 0.08, 0.7) },
    machineOn: () => { air(0, 0.08, 260, 1100, 0.8, { attack: 0.35 }); thump(0.03, 0.1, 140, 80, 0.3); mallet(523.25, 0.45, 0.08, 0.6); mallet(659.25, 0.57, 0.08, 0.9) },
    machineOff: () => { air(0, 0.05, 1500, 380, 0.9, { attack: 0.04 }); mallet(659.25, 0.1, 0.06, 0.5); mallet(523.25, 0.24, 0.06, 0.9) },
    // The bell at the pass, twice
    delivered: () => { for (const t of [0, 0.2]) for (const [f, v] of [[2093, 0.09], [3136, 0.045], [4186, 0.02]]) mallet(f, t, v, 1.3) },
    finished: () => [659.25, 830.61, 987.77, 830.61, 987.77, 1318.5].forEach((f, i) => mallet(f, [0, 0.11, 0.22, 0.38, 0.49, 0.62][i], 0.12 + i * 0.008, 0.5 + i * 0.15)),
    stuck: () => { air(0, 0.06, 3800, 2600, 0.9, { attack: 0.05, q: 0.5 }); mallet(329.63, 0.05, 0.13, 0.5); mallet(277.18, 0.28, 0.14, 1) },
    // The hands at the stove
    chop: () => { thump(0, 0.1, 430, 240, 0.045); air(0, 0.05, 1900, 1200, 0.02, { q: 3 }) },
    splash: () => { for (let i = 0; i < 6; i++) thump(i * 0.05 + Math.random() * 0.03, 0.06, 300 + Math.random() * 200, 720, 0.07); air(0, 0.05, 1200, 2400, 0.3, { attack: 0.03 }) },
    stir: () => { air(0, 0.04, 700, 1300, 0.45, { attack: 0.2, q: 1.8 }); mallet(1760, 0.3, 0.016, 0.3) },
    sip: () => { air(0, 0.05, 1500, 3400, 0.22, { attack: 0.12, q: 3 }); mallet(880, 0.42, 0.06, 0.3); mallet(1174.66, 0.54, 0.06, 0.6) },
    salt: () => { for (let i = 0; i < 3; i++) air(i * 0.06, 0.05, 5200, 4200, 0.035, { q: 1.5 }) },
    whoosh: () => { air(0, 0.08, 420, 1900, 0.36, { attack: 0.14, q: 1.4 }) },
    sizzle: () => { thump(0, 0.08, 230, 150, 0.08); air(0.02, 0.07, 4600, 3600, 0.6, { attack: 0.02, q: 0.6 }) },
    roll: () => { air(0, 0.045, 260, 420, 0.5, { attack: 0.2, q: 1.6 }) },
    slide: () => { air(0, 0.06, 900, 1700, 0.32, { attack: 0.14, q: 1.6 }); thump(0.3, 0.09, 220, 130, 0.09) },
    ding: () => { for (const [f, v] of [[1568, 0.08], [2349, 0.045]]) mallet(f, 0, v, 1.1) },
    scrub: () => { air(0, 0.04, 1300, 2100, 0.2, { attack: 0.08, q: 1.8 }) },
  },
  spellworks: {
    bed() {
      const parts = [
        steady(loop(nodes.brown), band('bandpass', 240, 0.6), 0.11), // wind round a tower
        steady(tone('triangle', 110), band('lowpass', 320), 0.013), // an open fifth, far down
        steady(tone('triangle', 164.8), band('lowpass', 380), 0.009),
      ]
      const fire = steady(loop(nodes.brown), band('bandpass', 300, 0.5), 0.11)
      return {
        on: () => parts.forEach((p) => p.to(true, 3)),
        machine: (on) => fire.to(on, on ? 2 : 3),
        stop: () => [...parts, fire].forEach((p) => p.stop()),
      }
    },
    // Glass chimes that never repeat; the cauldron; a dragon that breathes, or snores
    every: 2.9,
    beat(n, wait) {
      const scale = [880, 987.77, 1108.73, 1318.5, 1479.98, 1760]
      for (let i = 0; i < Math.random() * 3; i++) mallet(scale[(Math.random() * 6) | 0], wait + Math.random() * 2, 0.013, 1.8)
      if (running) for (let i = 0; i < 4; i++) thump(wait + Math.random() * 2.4, 0.022, 200 + Math.random() * 140, 540, 0.08, 0.6)
      else { air(wait, 0.03, 130, 210, 1.1, { attack: 0.6, q: 1.8 }); air(wait + 1.4, 0.022, 260, 130, 1, { attack: 0.3, q: 1.8 }) }
    },
    hello: () => { mallet(659.25, 0, 0.15, 1); mallet(880, 0.1, 0.15, 1); mallet(1318.5, 0.2, 0.14, 1.5) },
    arrived: () => { air(0, 0.04, 500, 2600, 0.5, { attack: 0.2, q: 1.6 }); [659.25, 880, 987.77, 1318.5].forEach((f, i) => mallet(f, 0.1 + i * 0.07, 0.07, 0.9)) },
    writing: () => { [1318.5, 1479.98, 1760, 1975.5, 2217.5, 2637].forEach((f, i) => mallet(f, i * 0.055, 0.035, 0.7)); air(0, 0.03, 2200, 5200, 0.4, { attack: 0.15, q: 1.4 }) },
    testing: () => { for (const [f, v] of [[440, 0.06], [443, 0.06], [880, 0.025]]) mallet(f, 0, v, 2.4) },
    // It wakes: a low friendly rumble
    machineOn: () => { for (let i = 0; i < 7; i++) thump(i * 0.09, 0.09, 105 + i * 5, 72, 0.13); air(0.1, 0.08, 180, 620, 0.9, { attack: 0.5 }); mallet(440, 0.7, 0.08, 0.9); mallet(659.25, 0.84, 0.08, 1.4) },
    machineOff: () => { air(0, 0.06, 520, 150, 1.4, { attack: 0.3 }); mallet(659.25, 0.2, 0.06, 0.8); mallet(440, 0.4, 0.06, 1.5) },
    // Off through the portal
    delivered: () => { air(0, 0.09, 300, 3400, 0.7, { attack: 0.45, q: 1.8 }); [880, 1108.73, 1318.5, 1760].forEach((f, i) => mallet(f, 0.5 + i * 0.06, 0.08, 1.3)) },
    finished: () => [440, 554.37, 659.25, 880, 1108.73, 1318.5, 1760].forEach((f, i) => mallet(f, i * 0.09, 0.1 + i * 0.006, 0.9 + i * 0.15)),
    stuck: () => { mallet(311.13, 0, 0.12, 0.8); mallet(329.63, 0.03, 0.09, 0.8); thump(0.5, 0.09, 180, 330, 0.12); thump(0.68, 0.09, 170, 300, 0.14) },
    // With the dragon
    splash: () => { for (let i = 0; i < 5; i++) thump(i * 0.05, 0.06, 300 + Math.random() * 200, 700, 0.07); air(0, 0.05, 1200, 2400, 0.25, { attack: 0.03 }) },
    whoosh: () => { air(0, 0.07, 500, 1800, 0.32, { attack: 0.14, q: 1.6 }) },
    chomp: () => { thump(0, 0.19, 240, 90, 0.1); air(0, 0.07, 1300, 700, 0.05); thump(0.2, 0.09, 200, 100, 0.09); thump(0.34, 0.08, 190, 95, 0.09); for (let i = 0; i < 4; i++) thump(0.62 + i * 0.07, 0.04, 120, 92, 0.1) },
    chime: () => { const f = [1318.5, 1479.98, 1760, 1975.5][(Math.random() * 4) | 0]; mallet(f, 0, 0.05, 0.9); mallet(f * 1.5, 0.05, 0.025, 0.9) },
    breathe: () => { air(0, 0.05, 900, 300, 0.35, { attack: 0.3 }); air(0.32, 0.17, 210, 760, 1.7, { attack: 0.22, q: 0.6 }); air(0.4, 0.07, 1500, 2600, 1.4, { attack: 0.3, q: 0.5 }) },
    stir: () => { air(0, 0.045, 420, 800, 0.7, { attack: 0.3, q: 1.8 }); for (let i = 0; i < 3; i++) thump(0.2 + i * 0.13, 0.035, 240, 480, 0.08) },
    poof: () => { thump(0, 0.12, 180, 420, 0.12); air(0, 0.08, 700, 2600, 0.5, { attack: 0.02, q: 0.7 }); [1318.5, 1760, 2217.5].forEach((f, i) => mallet(f, 0.14 + i * 0.07, 0.05, 0.9)) },
    brush: () => { air(0, 0.055, 1500, 2700, 0.24, { attack: 0.09, q: 1.6 }) },
    // A dragon's giggle, a sneeze, a purr
    giggle: () => { for (let i = 0; i < 4; i++) thump(i * 0.1, 0.1, 230 + i * 26, 330 + i * 26, 0.075) },
    sneeze: () => { air(0, 0.05, 420, 1500, 0.22, { attack: 0.18 }); thump(0.24, 0.2, 260, 78, 0.22); air(0.24, 0.17, 1300, 280, 0.6, { attack: 0.01, q: 0.6 }) },
    purr: () => { for (let i = 0; i < 12; i++) thump(i * 0.06, 0.06, 118, 88, 0.055) },
  },
}
const set = () => SETS[theme] ?? SETS.factory

/* ── When they may sound ── */

// Seconds before the same kind may sound again; work sounds share one turn.
const REST = { chime: 0.6, brush: 0.8, giggle: 0.5, purr: 1, chomp: 1.5, breathe: 3, sneeze: 3, chop: 0.28, salt: 0.3, scrub: 0.5, stir: 1.2, roll: 0.8, whoosh: 0.6, sizzle: 0.6, ding: 2, tap: 0.4, rattle: 0.5, tug: 0.6, kick: 2, pop: 2, clack: 0.8, paper: 1, coal: 2, hatch: 4, pump: 1.7, hiss: 5, writing: 9, testing: 9, arrived: 1.5, machineOn: 3, machineOff: 3, delivered: 2, finished: 1.5, stuck: 6 }
const ORDER = ['stuck', 'finished', 'delivered', 'machineOn', 'machineOff', 'arrived', 'testing', 'writing']
const GAP = 1.1 // seconds between any two

/** Something happened. Many at once take turns; more than three waiting, and the least important are dropped. */
export function play(name) {
  // The work at the machine has to fit the movement: now or not at all, and it holds nobody else up
  if (!ORDER.includes(name)) {
    if (state() !== 'on' || hidden || !set()[name] || now() - (lastAt[name] ?? -99) < (REST[name] ?? 1.8)) return
    lastAt[name] = now()
    return set()[name]()
  }
  if (state() !== 'on' || hidden || !set()[name] || queue.includes(name)) return
  queue.push(name)
  queue.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
  queue.length = Math.min(queue.length, 3)
  turn()
}

function turn() {
  const t = now()
  if (!queue.length || t - (lastAt.any ?? -9) < GAP) return
  const name = queue.shift()
  const kind = name === 'testing' ? 'writing' : name
  if (t - (lastAt[kind] ?? -99) < REST[name]) return turn()
  lastAt[kind] = lastAt.any = t
  set()[name]()
}

function tick() {
  if (state() !== 'on' || hidden) return
  turn()
  const s = set()
  if (nextBeat < now()) nextBeat = now() + 0.4
  if (nextBeat - now() < 0.6) {
    s.beat(tick.n = (tick.n ?? 0) + 1, nextBeat - now())
    nextBeat += s.every
  }
}

/* ── Switches ── */

export const state = () => (!wanted ? 'off' : audio?.state === 'running' && nodes ? 'on' : 'waiting')
export const getVolume = () => volume

const level = () => (wanted && !hidden ? volume * volume * LOUD * 1.6 : 0)
const settle = (time = 0.15) => nodes?.master.gain.setTargetAtTime(level(), now(), time)

/** `told` is called with the state each time it changes. */
export function init({ on, vol, told }) {
  tell = told
  if (Number.isFinite(vol)) volume = Math.max(0, Math.min(1, vol))
  wanted = on
  tell(state())
}

/** Has to be called from a click or a key. */
export async function start() {
  if (starting) return
  starting = true
  wanted = true
  if (!audio) {
    audio = new AudioContext({ latencyHint: 'playback' })
    audio.onstatechange = () => tell(state())
    build()
  }
  // Browsers may leave this waiting for ever instead of failing
  await Promise.race([audio.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))])
  starting = false
  if (state() === 'on') {
    settle(0.03)
    if (!bed) {
      bed = set().bed()
      bed.on()
      bed.machine(running)
    }
    clearInterval(ticker)
    ticker = setInterval(tick, 250)
    lastAt.any = now()
    set().hello()
  }
  tell(state())
}

export function stop() {
  wanted = false
  clearInterval(ticker)
  queue = []
  settle(0.06)
  tell(state())
  const mine = audio
  // Nothing runs while it is off
  setTimeout(() => { if (!wanted) mine?.suspend() }, 500)
}

export function setVolume(v) {
  volume = Math.max(0, Math.min(1, v))
  settle(0.04)
}

export function setMachine(on) {
  if (running === on) return
  running = on
  bed?.machine(on)
}

export function setTheme(id) {
  if (theme === id) return
  theme = id
  bed?.stop()
  bed = null
  if (nodes) {
    bed = set().bed()
    bed.on()
    bed.machine(running)
  }
}

/** Silence while nobody sees the page. */
export function setHidden(value) {
  hidden = value
  queue = []
  if (!wanted || !audio) return
  settle(0.05)
  if (hidden) setTimeout(() => { if (hidden) audio.suspend() }, 300)
  else audio.resume().then(() => settle(0.4), () => {})
}
