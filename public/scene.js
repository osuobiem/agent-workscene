// The simulation: takes snapshots, moves the people, paints the frame. Knows nothing of the page
// around it except the callbacks it is given.
//
// Four canvases lie on each other: the rooms (painted once), everything that moves, the light of
// the evening (small and soft, multiplied onto what is below), and the signs, which stay readable.
import { drawText, fit, measure, setUnit, wrap } from './font.js'
import { areasOf, awake, makeLayout } from './layout.js'
import { ACCENTS, drawPerson, ease, footShadow, lookOf, REST } from './people.js'
import { Album, blend, canvas, clamp, clear, INK, INK_WIDTH, pen, shade } from './pixel.js'
import { themeById } from './themes.js'

// New pictures a second. Each one costs the computer about the same, whatever is in it, so there are
// only as many as the movement needs; [while the page is in use, while another window is]
const WALKING = [30, 20] // or cheering
const STOKING = [20, 12] // somebody works the machine
const SITTING = [15, 10] // small movements
const BREAK_MS = 25 * 60_000 // how long a finished worker stays in the break area
const LIVE = (w) => w.state !== 'finished' && w.state !== 'gone'

export class Scene {
  constructor(el, { still = () => false, onMoved = () => {}, onEvent = () => {}, onMachine = () => {}, hour = null } = {}) {
    this.layers = Object.fromEntries([...el.children].map((c) => [c.dataset.layer, c]))
    this.g = pen(this.layers.people.getContext('2d'))
    this.top = pen(this.layers.signs.getContext('2d'))
    this.album = new Album()
    this.album.set = 'factory'
    this.still = still
    this.onMoved = onMoved
    this.onEvent = (name) => this.quiet || onEvent(name)
    this.onMachine = onMachine
    this.fixedHour = hour
    this.theme = themeById('factory')
    this.state = null
    this.actors = new Map()
    this.slots = new Map() // control id -> [worker id]
    this.sparks = []
    this.bubbles = []
    this.pops = []
    this.shift = null
    this.nextBubble = 0
    this.t = 0
    this.frame = 0
    this.selected = ''
    this.hovered = ''
    this.size = { W: 480, H: 280, scale: 3 }
    this.unit = 3
    this.heat = 0 // of the machine, 0 to 1
    this.rig = freshRig()
    this.critter = null
    this.nextCritter = 14
    this.cat = { mode: 'sleep', x: 0, y: 0, until: 20, dir: 1, target: 0 }
    this.timer = 0
    this.painted = false
    this.glows = new Map()
    this.bubbles = []
    document.addEventListener('visibilitychange', () => this.wake())
  }

  hour() {
    if (this.fixedHour !== null) return this.fixedHour
    const d = new Date()
    return d.getHours() + d.getMinutes() / 60
  }

  setTheme(id) {
    this.theme = themeById(id)
    this.painted = false
    this.album.set = this.theme.id
    // Another place, other work
    this.shift = null
    this.sparks = []
    this.rig = freshRig()
    this.wake()
  }

  /** W: width in units; H: the height there is to fill; unit: CSS pixels for one unit; ratio: device pixels for one of those. */
  resize(W, H, unit, ratio) {
    const scale = unit * ratio
    setUnit(unit)
    this.unit = unit
    const same = W === this.size.W && H === this.size.H && this.layout
    if (same && scale === this.size.scale) return
    this.size = { W, H, scale }
    this.relayout(true)
    this.wake()
  }

  /* ── What the data says ── */

  setState(state, { quiet = false, now = Date.now() } = {}) {
    const first = !this.state
    this.quiet = quiet || first
    const before = this.state?.machine?.holder?.owner ?? null
    const holder = state.machine?.holder
    if (holder && holder.owner !== before) this.onEvent('machineOn')
    else if (!holder && before) this.onEvent('machineOff')
    this.onMachine(Boolean(holder))
    this.state = state
    this.now = now
    const present = new Set()
    for (const c of state.controls) {
      if (c.owner) present.add(c.owner)
      let slots = this.slots.get(c.id)
      if (!slots) this.slots.set(c.id, (slots = []))
      const live = c.workers.filter(LIVE)
      slots.forEach((id, i) => {
        if (!id || live.some((w) => w.id === id)) return
        // The desk stays while its owner still celebrates at it.
        const a = this.actors.get(id)
        const w = c.workers.find((x) => x.id === id)
        if (!(a && w?.state === 'finished' && (a.data.state !== 'finished' || a.cheer > this.t))) slots[i] = null
      })
      for (const w of live) {
        if (slots.includes(w.id)) continue
        const free = slots.indexOf(null)
        if (free >= 0) slots[free] = w.id
        else slots.push(w.id)
      }
      while (slots.length && slots.at(-1) === null) slots.pop()
    }
    for (const id of this.slots.keys()) if (!state.controls.some((c) => c.id === id)) this.slots.delete(id)
    this.relayout(false)

    const resting = state.controls
      .flatMap((c) => c.workers)
      .filter((w) => w.state === 'finished' && !w.helper && now - w.finishedAt < BREAK_MS)
      .sort((a, b) => b.finishedAt - a.finishedAt)
      .slice(0, this.layout.lounge.seats.length)
    // Whoever sits stays seated: a newcomer takes a free place.
    const ids = resting.map((w) => w.id)
    this.seated = (this.seated ?? []).map((id) => (ids.includes(id) ? id : null)).slice(0, this.layout.lounge.seats.length)
    for (const id of ids) {
      if (this.seated.includes(id)) continue
      const free = this.seated.indexOf(null)
      if (free >= 0) this.seated[free] = id
      else this.seated.push(id)
    }

    for (const c of state.controls) {
      if (c.owner) this.upsert(c.owner, { boss: true, data: c, control: c, first })
      for (const w of c.workers) {
        if (!LIVE(w) && !this.seated.includes(w.id)) continue
        present.add(w.id)
        this.upsert(w.id, { boss: false, data: w, control: c, first })
      }
    }
    for (const a of this.actors.values()) if (!present.has(a.id) && !a.leaving) this.sendHome(a, first)
    for (const a of this.actors.values()) this.direct(a, first)
    this.placeSeats()
    this.wake()
  }

  accentOf = (w) => ACCENTS[w.color % ACCENTS.length]

  upsert(id, { boss, data, control, first }) {
    let a = this.actors.get(id)
    if (!a) {
      a = { id, boss, x: 0, y: 0, path: [], dx: 0, dy: 0, walked: 0, tool: 1, pose: { ...REST }, phase: (data.look % 97) / 9, isNew: true, fresh: !first }
      this.actors.set(id, a)
      if (!first && !boss && LIVE(data)) this.onEvent('arrived')
    }
    if (a.data && !boss && a.data.state !== data.state && ['writing', 'testing', 'stuck'].includes(data.state)) this.onEvent(data.state)
    a.leaving = false
    a.boss = boss // a session that takes on workers moves up to the balcony
    if (a.data && a.data.now !== data.now) a.said = 0
    if (a.data && a.data.state !== data.state) a.tool = 0
    if (a.data && !boss && a.data.state !== 'finished' && data.state === 'finished') {
      a.cheer = this.t + 3.2
      this.onEvent('finished')
    }
    if (a.data && !boss && a.data.state !== 'delivering' && data.state === 'delivering') this.onEvent('delivered')
    a.data = data
    a.control = control
    a.look = lookOf(data.look, boss ? ['#e5534b', '#2fbdb0', '#f08a35', '#4f9fe8'][data.look % 4] : this.accentOf(data))
  }

  /** The place an actor should be at, by its state. */
  placeOf(a) {
    const L = this.layout
    const area = L.areas.get(a.control?.id)
    const q = this.state.machine?.queue ?? []
    if (a.boss) return a.data.state === 'machine' ? L.machine.use : area?.boss
    if (a.data.state === 'finished') {
      if (a.cheer > this.t && a.place) return a.place
      return L.lounge.seats[this.seated.indexOf(a.id)] ?? L.lounge.door.spot
    }
    if (a.data.state === 'machine') return L.machine.use
    if (a.data.state === 'queueing') {
      const i = q.findIndex((j) => j.owner === a.id)
      if (i >= 0) return L.machine.queueAt(i, q.length)
    }
    if (a.data.state === 'delivering' && !(a.delivered && this.t - a.delivered > 5)) return L.lounge.delivery.spot
    const slot = this.slots.get(a.control.id)?.indexOf(a.id) ?? -1
    return area?.desks[slot] ?? area?.desks.at(-1)
  }

  placeSeats() {
    this.crates = []
    const m = this.state.machine
    if (!m) return
    m.queue.forEach((j, i) => {
      const a = this.actors.get(j.owner)
      const spot = this.layout.machine.queueAt(i, m.queue.length)
      if (!(a && a.data.state === 'queueing')) this.crates.push({ spot, job: j, actor: a, low: i % 2 })
    })
  }

  direct(a, jump) {
    if (a.leaving) return
    if (a.data.state !== 'delivering') a.delivered = 0
    const to = this.placeOf(a)
    if (!to || a.place === to) return
    const teleport = jump || this.still() || (a.isNew && !a.fresh)
    if (a.isNew && a.fresh && !teleport) {
      const door = this.layout.lounge.door.spot
      Object.assign(a, { x: door.x, y: door.y, from: door, carry: true })
    }
    a.isNew = false
    if (teleport) Object.assign(a, { x: to.x, y: to.y, path: [], place: to, from: to })
    else this.walk(a, to)
  }

  walk(a, to) {
    const L = this.layout
    const rowAt = Math.max(0, L.lanes.findIndex((l) => a.y >= l.top && a.y < l.bottom))
    const from = a.path.length ? null : (a.place ?? a.from)
    const path = from?.via ? [...from.via].reverse().map((p) => ({ ...p })) : []
    const last = path.at(-1) ?? a
    path.push({ x: last.x, y: L.lanes[rowAt].y })
    const target = to.via?.[0] ?? to
    if (rowAt !== to.row) path.push({ x: L.aisle, y: L.lanes[rowAt].y }, { x: L.aisle, y: L.lanes[to.row].y })
    path.push({ x: target.x, y: L.lanes[to.row].y }, ...(to.via ?? []), { x: to.x, y: to.y })
    a.path = path
    a.place = to
    let far = 0
    let p = a
    for (const s of path) {
      far += Math.abs(s.x - p.x) + Math.abs(s.y - p.y)
      p = s
    }
    a.speed = Math.max(46, Math.min(120, far / 5.5))
  }

  sendHome(a, jump) {
    if (jump || this.still()) {
      this.actors.delete(a.id)
      return
    }
    a.leaving = true
    this.walk(a, this.layout.lounge.door.spot)
  }

  relayout(force) {
    const areas = areasOf(this.state?.controls ?? [], (c) => this.slots.get(c.id)?.length ?? 0)
    if (!areas.length) areas.push({ id: '', slots: 0 })
    const key = `${this.size.W}x${this.size.H}|${areas.map((a) => `${a.id}:${a.slots}`).join()}`
    if (!force && key === this.layoutKey) return
    this.layoutKey = key
    this.layout = makeLayout(this.size.W, this.size.H, areas)
    const { W, H } = this.layout
    const { scale } = this.size
    this.album.at(scale)
    for (const [name, c] of Object.entries(this.layers)) {
      const k = name === 'light' ? 1 : scale
      const [w, h] = [Math.round(W * k), Math.round(H * k)]
      if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h })
    }
    this.onMoved('size')
    this.painted = false
    this.critter = null
    Object.assign(this.cat, { ...this.layout.lounge.cat, mode: 'sleep', until: this.t + 20 })
    // Everybody straight to their place in the new building.
    for (const a of this.actors.values()) {
      if (a.leaving) {
        this.actors.delete(a.id)
        continue
      }
      a.place = null
      const to = a.data && this.state && this.placeOf(a)
      if (to && !a.isNew) Object.assign(a, { x: to.x, y: to.y, place: to, from: to, path: [] })
    }
    this.bubbles = []
    this.sparks = []
    if (this.state && this.seated) this.placeSeats()
  }

  /* ── The clock ── */

  wake() {
    if (document.hidden || !this.state || this.paused) {
      clearTimeout(this.sleep)
      cancelAnimationFrame(this.timer)
      this.timer = 0
      return
    }
    if (this.still()) {
      this.t = 1.4
      if (!this.timer)
        this.timer = requestAnimationFrame(() => {
          this.timer = 0
          this.heat = this.state.machine?.holder ? 1 : 0
          this.stillShift()
          this.pose(1)
          this.draw()
        })
      return
    }
    if (this.timer) return
    let last = performance.now()
    // Sleeps until shortly before the next picture is due: waking for every one the screen could show costs too
    const next = () => {
      clearTimeout(this.sleep)
      this.sleep = setTimeout(() => { if (this.timer === -1) this.timer = requestAnimationFrame(step) }, Math.max(0, last + 1000 / this.rate() - 12 - performance.now()))
      this.timer = -1
    }
    const step = (now) => {
      this.timer = 0
      if (document.hidden || this.paused || this.still()) return this.wake()
      // A picture may be asked for sooner than the screen shows one
      if (now - last < 1000 / this.rate() - 4) return void (this.timer = requestAnimationFrame(step))
      this.timer = -1 // under way: a wake() from inside must not start a second clock
      const dt = clamp((now - last) / 1000, 0, 0.12)
      last = now
      this.t += dt
      this.frame++
      this.update(dt)
      this.draw()
      next()
    }
    next()
  }
  /** Somebody walks or cheers: names and bubbles move with them. */
  moving() {
    if (this.cat.mode === 'chase') return true
    for (const a of this.actors.values()) if (a.path.length || a.cheer > this.t) return true
    return false
  }

  rate() {
    const pace = this.moving() ? WALKING : this.shift?.who ? STOKING : SITTING
    return pace[document.hasFocus() ? 0 : 1]
  }

  pause(on) {
    this.paused = on
    this.wake()
  }

  update(dt) {
    this.dt = dt
    this.heat += ((this.state.machine?.holder ? 1 : 0) - this.heat) * Math.min(1, dt * 1.5)
    for (const a of this.actors.values()) {
      let left = a.path.length ? a.speed * dt : 0
      while (left > 0 && a.path.length) {
        const p = a.path[0]
        const dx = p.x - a.x
        const dy = p.y - a.y
        const d = Math.hypot(dx, dy)
        if (d < 0.5) {
          a.path.shift()
          continue
        }
        const go = Math.min(left, d)
        a.x += (dx / d) * go
        a.y += (dy / d) * go
        a.walked += go
        Object.assign(a, { dx: dx / d, dy: dy / d })
        left -= go
      }
      if (!a.path.length) {
        if (a.leaving) {
          this.actors.delete(a.id)
          continue
        }
        a.carry = false
        if (a.data.state === 'delivering' && a.place === this.layout.lounge.delivery.spot && !a.delivered) {
          a.delivered = this.t
          this.pops.push({ kind: 'star', x: a.x, y: a.y - 34, from: this.t, text: a.data.pr ? `#${a.data.pr.number}` : '' })
          this.confetti(this.layout.lounge.delivery.x + 23, this.layout.lounge.delivery.y + 20, 14)
        }
        if (a.cheer && Math.random() < 0.25 && a.cheer > this.t) this.confetti(a.x, a.y - 30, 2)
        // The feast is over, or the parcel is gone: on to the next place.
        if ((a.cheer && a.cheer <= this.t) || a.delivered) {
          if (a.cheer <= this.t) a.cheer = 0
          this.direct(a, false)
        }
      }
    }
    this.pose(1 - Math.exp(-dt * 13))
    for (const s of this.sparks) {
      s.life -= dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.vy += s.g * dt
      s.turn += s.spin * dt
    }
    this.sparks = this.sparks.filter((s) => s.life > 0).slice(-140)
    this.updateShift(dt)
    this.updateBubbles()
    this.updateCat(dt)
    this.updateCritter(dt)
    if (this.frame % 6 === 0) this.onMoved('people')
    if (this.frame % 4500 === 0) this.painted = false // the sky moves on
  }

  /** The worker who uses the machine, once there; null while the robot stands in. */
  stoker() {
    for (const a of this.actors.values()) if (a.data?.state === 'machine' && a.place === this.layout.machine.use && !a.path.length && !(a.cheer > this.t)) return a
    return null
  }

  updateShift(dt) {
    const { rig, theme } = this
    const holder = this.state.machine?.holder
    const M = this.layout.machine
    rig.flare = Math.max(0, rig.flare - dt * 0.75)
    theme.tick?.(rig, dt, Boolean(holder))
    rig.who = this.shift?.x ?? -20
    rig.needle += ((holder ? 0.28 : 0) - rig.needle) * dt * 0.035
    if (!holder || !theme.spots) {
      this.shift = null
      rig.door = Math.max(0, rig.door - dt * 2)
      rig.lever = rig.bellows = 0
      return
    }
    const a = this.stoker()
    if (!this.shift) {
      this.shift = new Shift(theme)
      rig.needle = 0.45
    }
    const s = this.shift
    if (s.who !== a) {
      // Hands over: the next one starts where they stand
      s.who = a
      if (a) Object.assign(s, { x: a.x - M.x, y: a.y - M.y - 70, held: '', load: 0, step: null, steps: [], before: [] })
    }
    s.update(dt, rig, (Date.now() - holder.since) / 60_000, (what) => this.answer(what, M))
    if (a) Object.assign(a, { x: M.x + s.x, y: M.y + 70 + s.y })
  }

  /** Without motion: one clear moment, with the shovel full before the open hatch. */
  stillShift() {
    const M = this.layout.machine
    const { at = 'hatch', rig = {}, ...work } = this.theme.still ?? {}
    const [x, y] = this.theme.spots[at]
    const on = Boolean(this.state.machine?.holder)
    Object.assign(this.rig, { door: on ? 1 : 0, flare: on ? 0.4 : 0, needle: 0.6, bellows: 0, lever: 0, ...(on ? rig : {}) })
    this.shift = on ? Object.assign(new Shift(this.theme), { who: this.stoker(), x: x - 2, y, held: 'shovel', load: 1, step: { name: 'ready', arg: 1 }, ...work }) : null
    if (this.shift?.who) Object.assign(this.shift.who, { x: M.x + x - 2, y: M.y + 70 + y })
  }

  /** What the machine does back. */
  answer(what, M) {
    const k = this.kit(0, 0, 0)
    const [cx, cy] = [M.x + 38, M.y + 50]
    const s = this.shift
    const own = this.theme.answers?.[what]
    if (own) {
      const throwOne = (o) => this.sparks.push({ kind: 'spark', g: 100, life: 0.5, vx: 0, vy: 0, turn: 0, spin: 0, ...o })
      const star = (x, y, kind = 'star') => { this.pops.push({ kind, x, y, from: this.t }) }
      const sound = own({ k, M, s, throwOne, star, x: M.x + s.x, y: M.y + 70 + s.y })
      if (sound) this.onEvent(sound)
      return
    }
    const burst = (n, x, y) => { for (let i = 0; i < n; i++) this.sparks.push({ kind: 'spark', x, y, vx: -20 - Math.random() * 60 + Math.random() * 40, vy: -20 - Math.random() * 50, g: 130, life: 0.4 + Math.random() * 0.5, turn: 0, spin: 0, c: Math.random() < 0.5 ? '#ffe45e' : '#ff9d2e' }) }
    if (what === 'coal') for (let i = 0; i < 6; i++) this.sparks.push({ kind: 'coal', x: M.x + s.x + 17, y: M.y + 70 + s.y - 14, vx: 38 + Math.random() * 16, vy: -22 - Math.random() * 12, g: 95, life: 0.42, turn: 0, spin: 0, c: '#3b3448' })
    if (what === 'coal' || what === 'crate') { burst(10, cx - 6, cy); for (let i = 0; i < 3; i++) k.smoke(M.x + 60, M.y - 3, '#cfc6d6', 1.4) }
    if (what === 'poke') burst(6, cx - 6, cy + 2)
    if (what === 'pump') burst(2, cx - 4, cy)
    if (what === 'hiss') for (let i = 0; i < 9; i++) k.smoke(M.x - 24 + Math.random() * 9, M.y + 70 - Math.random() * 5, '#ffffff', 1.1)
    if (what === 'vent') for (let i = 0; i < 9; i++) k.smoke(M.x + 28 + Math.random() * 6, M.y + 7 - Math.random() * 6, '#ffffff', 1.2)
    if (what === 'sweat') for (const v of [-1, 1]) this.sparks.push({ kind: 'drop', x: M.x + s.x + v * 6, y: M.y + 70 + s.y - 28, vx: v * 14, vy: -16, g: 70, life: 0.7, turn: 0, spin: 0, c: '#5cc8ff' })
    if (what === 'scoop') for (let i = 0; i < 3; i++) this.sparks.push({ kind: 'coal', x: M.x - 33 + Math.random() * 8, y: M.y + 58, vx: (Math.random() - 0.5) * 20, vy: -16, g: 110, life: 0.4, turn: 0, spin: 0, c: '#3b3448' })
    if (what === 'good') this.pops.push({ kind: 'star', x: M.x + s.x + 9, y: M.y + 70 + s.y - 28, from: this.t })
    this.onEvent({ coal: 'coal', crate: 'coal', hatch: 'hatch', pump: 'pump', hiss: 'hiss', vent: 'hiss' }[what] ?? '')
  }

  updateBubbles() {
    this.bubbles = this.bubbles.filter((b) => b.until > this.t && this.actors.has(b.id) && !this.actors.get(b.id).path.length)
    if (this.t < this.nextBubble) return
    this.nextBubble = this.t + 2.6
    if (this.bubbles.length >= (this.layout.narrow ? 1 : 2)) return
    const pick = [...this.actors.values()]
      .filter((a) => !a.path.length && !a.leaving && a.data.now && a.place?.talk !== '' && a.data.state !== 'finished' && a.data.state !== 'asleep' && this.t - (a.said || -99) > 9)
      .filter((a) => !this.bubbles.some((b) => b.id === a.id || (Math.abs(b.x - a.x) < 145 && Math.abs(b.y - a.y) < 50)))
      .sort((a, b) => (a.said || 0) - (b.said || 0))[0]
    if (!pick) return
    pick.said = this.t
    const size = this.type(4.9)
    // Over a desk there is room for one line, so the boss behind it stays in sight
    const lines = pick.place?.talk === 'above' ? [fit(pick.data.now, 124, size)] : wrap(pick.data.now, 86, 2, size)
    this.bubbles.push({ id: pick.id, x: pick.x, y: pick.y, lines, size, from: this.t, until: this.t + 5 })
  }

  updateCat(dt) {
    const c = this.cat
    const { room } = this.layout.lounge
    const floor = room.y + room.h - 5
    // In the kitchen a mouse comes by. The cat is after it, but only a bit, and never gets it.
    const m = this.theme.prey ? this.critter : null
    const near = m && m.y > room.y + room.wall ? Math.abs(m.x - c.x) : Infinity
    const past = near < 46 && (m.x - c.x) * m.dir > 6
    if (c.mode !== 'chase' && past && this.t > (c.tired ?? 0)) Object.assign(c, { mode: 'chase', until: this.t + 2.6 + Math.random() * 1.6, pace: 0 })
    if (c.mode === 'chase') {
      if (this.t > c.until || near > 120) return void Object.assign(c, { mode: 'sit', hop: 0, until: this.t + 7, tired: this.t + 9 })
      c.dir = m.dir
      m.scared = this.t + 1.5
      c.pace = Math.min(80, (c.pace ?? 0) + 130 * dt)
      c.x = clamp(c.x + c.dir * Math.min(c.pace * dt, Math.max(0, near - 17)), 14, room.w - 14)
      c.y += (floor - c.y) * Math.min(1, dt * 6)
      c.hop = near < 26 ? Math.abs(Math.sin(this.t * 8)) * 4.5 : 0
      return
    }
    if (c.mode === 'walk') {
      const d = c.target - c.x
      c.dir = d > 0 ? 1 : -1
      c.x += Math.sign(d) * Math.min(Math.abs(d), 16 * dt)
      c.y += (floor - c.y) * Math.min(1, dt * 2)
      if (Math.abs(d) < 1) Object.assign(c, { mode: Math.random() < 0.6 ? 'sit' : 'sleep', until: this.t + 12 + Math.random() * 30 })
    } else if (this.t > c.until) {
      if (c.mode === 'sleep') Object.assign(c, { mode: 'sit', until: this.t + 3 })
      else Object.assign(c, { mode: 'walk', target: 24 + Math.random() * (room.w - 90) })
    }
  }

  updateCritter(dt) {
    if (!this.critter) {
      if (this.t < this.nextCritter) return
      const { lanes } = this.layout
      // Where there is something to chase, it likes to cross the cat's floor
      const lane = this.theme.prey && Math.random() < 0.5 ? lanes.at(-1) : lanes[(Math.random() * lanes.length) | 0]
      const dir = Math.random() < 0.5 ? 1 : -1
      this.critter = { x: dir > 0 ? -14 : this.layout.W + 14, y: lane.y + 5, dir }
      return
    }
    this.critter.x += this.critter.dir * (this.critter.scared > this.t ? 72 : 34) * dt
    if (this.critter.x < -20 || this.critter.x > this.layout.W + 20) {
      this.critter = null
      this.nextCritter = this.t + 25 + Math.random() * 40
    }
  }

  confetti(x, y, n) {
    for (let i = 0; i < n; i++)
      this.sparks.push({ kind: 'paper', x, y, vx: (Math.random() - 0.5) * 62, vy: -20 - Math.random() * 46, g: 85, life: 1.1 + Math.random() * 0.6, turn: Math.random() * 3, spin: (Math.random() - 0.5) * 14, c: ACCENTS[(Math.random() * 8) | 0] })
  }

  /* ── Poses ── */

  /** Moves everybody's body towards what they do now; `part` 1 is at once. */
  pose(part) {
    for (const a of this.actors.values()) {
      if (!a.data) continue
      const to = this.poseOf(a)
      ease(a.pose, to, part)
      // These are quick or have a rhythm of their own
      a.pose.stride = to.stride ?? a.pose.stride
      a.pose.eyes = to.eyes ?? 1
      a.pose.hop = to.hop ?? 0
      a.pose.squash = to.squash ?? 0
      a.item = to.item ?? ''
      a.tool += (1 - a.tool) * (part === 1 ? 1 : part * 0.45)
    }
  }

  poseOf(a) {
    const s = a.data.state
    const t = this.t + a.phase
    const eyes = t % 3.9 < 0.13 ? 0 : 1
    const breathe = Math.sin(t * 2.1) * 0.22
    const base = { eyes, bob: breathe, squash: Math.sin(t * 2.1) * 0.018, tilt: Math.sin(t * 0.7) * 0.03 }
    if (a.path.length) return this.walkPose(a, base, a.dx, a.dy, a.walked, a.carry || (s === 'delivering' && !a.delivered))
    if (s === 'machine' && this.shift?.who === a) return this.shift.pose(base)
    if (a.boss && a.place?.roam) {
      // Paces the balcony now and then
      const c = (this.t + a.phase * 3) % 26
      const still = this.still() || s === 'asleep'
      const way = still ? 0 : c < 5 ? c / 5 : c < 13 ? 1 : c < 18 ? 1 - (c - 13) / 5 : 0
      a.shift = (way - 0.5) * 1.4 * a.place.roam
      if (way > 0 && way < 1) return this.walkPose(a, base, c < 5 ? 1 : -1, 0, way * 1.4 * a.place.roam, false)
      if (s === 'asleep') return { ...base, eyes: 0, smile: 0.2, tilt: 0.16 + Math.sin(t * 1.2) * 0.03, bob: Math.sin(t * 1.2) * 0.5 }
      if (s === 'writing') return { ...base, rx: 8.4, ry: -15 + Math.sin(t * 5) * 1.6, lx: -5.4, ly: -7.4, mouth: Math.max(0, Math.sin(t * 9)), turn: 0.25 }
      if (s === 'thinking') return thinking(base, t)
      if (s === 'reading' || s === 'testing') return reading(base, t)
      return sipping(base, t, 7.5)
    }
    a.shift = 0
    if (s === 'machine' && this.shift?.who === a) return this.shift.pose(base)
    if (a.cheer > this.t) return { ...base, lx: -8, ly: -25 + Math.sin(t * 12), rx: 8, ry: -25 - Math.sin(t * 12), smile: 1, eyes: 0, hop: Math.abs(Math.sin(t * 5.5)) * 6.5, squash: 0.14 - Math.abs(Math.sin(t * 5.5)) * 0.24 }
    if (s === 'finished') return a.place?.sit ? { ...sipping(base, t, 9), sit: 1, smile: 1 } : base
    if (s === 'queueing') return queueing(base, t)
    if (s === 'delivering') return { ...base, turn: 0.95, lx: 7.4, ly: -11, rx: 7.8, ry: -10, smile: 1 }
    if (s === 'reading' || s === 'arriving') return reading(base, t)
    if (s === 'thinking') return thinking(base, t)
    if (s === 'waiting') return waiting(base, t)
    if (s === 'stuck') {
      // In despair, then a few blows at the thing that will not work
      const c = t % 6.4
      if (c < 3.4) return { ...base, lx: -7.4, ly: -20.6, rx: 7.4, ry: -20.6, smile: -1, mouth: 0.6, tilt: Math.sin(t * 7) * 0.06 * (c < 1.4 ? 1 : 0.2), squash: 0.03 }
      const hit = Math.max(0, Math.sin(t * 9))
      return { ...base, turn: 0.35, lx: 4.6, ly: -9, rx: 9 - hit * 0.6, ry: -18 + hit * 8, smile: -1, brow: -1, lean: hit * 0.12, squash: hit * 0.07, mouth: hit * 0.5, item: 'wrench', lookX: 1.2, lookY: 0.7 }
    }
    return { ...base, ...this.theme.poses[s === 'testing' ? 'testing' : 'writing'](t) }
  }

  walkPose(a, base, dx, dy, walked, carry) {
    const stride = walked * 0.42
    const swing = Math.sin(stride)
    const sideways = Math.abs(dx) > Math.abs(dy)
    const p = { ...base, stride, bob: -Math.abs(Math.cos(stride)) * 0.7, squash: Math.cos(stride * 2) * 0.045, turn: sideways ? Math.sign(dx) * 0.95 : 0, back: !sideways && dy < 0 ? 1 : 0, tilt: swing * 0.02 }
    if (carry) return { ...p, lx: sideways ? p.turn * 7 : -5, ly: -9.6, rx: sideways ? p.turn * 7.4 : 5, ry: -9, item: 'parcel', smile: 1 }
    if (sideways) return { ...p, lx: swing * 4 + p.turn, ly: -6.6 + Math.abs(swing) * 0.7, rx: -swing * 4 + p.turn, ry: -6.6 + Math.abs(swing) * 0.7 }
    return { ...p, ly: -6.6 + swing, ry: -6.6 - swing }
  }

  /* ── The picture ── */

  /** Text never gets smaller than about 11 pixels on the screen, however small a unit is. */
  type(size) {
    return Math.max(size, 11 / this.unit)
  }

  /** The tools a theme's own drawing gets. */
  kit(x, y, t, extra = {}) {
    const moving = !this.still()
    return {
      ctx: this.g.ctx, g: this.g, x, y, t, ...extra,
      /** True about `rate` times a second. */
      every: (rate) => moving && Math.random() < rate * (this.dt ?? 0),
      spark: (sx, sy) => {
        if (!moving || Math.random() > 30 * (this.dt ?? 0)) return
        this.sparks.push({ kind: 'spark', x: sx, y: sy, vx: (Math.random() - 0.5) * 70, vy: -14 - Math.random() * 36, g: 150, life: 0.25 + Math.random() * 0.35, turn: 0, spin: 0, c: Math.random() < 0.5 ? '#ffd45e' : '#ff9d42' })
      },
      smoke: (sx, sy, c = '#ffffff', size = 1) => {
        if (moving) this.sparks.push({ kind: 'smoke', size, x: sx, y: sy, vx: 1.5 + Math.random() * 3, vy: -8 - Math.random() * 4, g: 2, life: 2.6, turn: 0, spin: 0, c })
      },
      crumb: (sx, sy, c) => {
        if (moving) this.sparks.push({ kind: 'paper', x: sx, y: sy, vx: (Math.random() - 0.5) * 34, vy: -18 - Math.random() * 16, g: 120, life: 0.55, turn: 0, spin: 9, c })
      },
      /** Letters in the air, above the light. */
      say: (text, sx, sy, size, a) => this.labels.push(() => this.top.alpha(a, () => drawText(this.top.ctx, text, sx, sy, '#ffffff', { size, weight: 700, edge: INK, width: 0.9 }))),
      /** Warm light on whoever stands near, by day as well. */
      shine: (gx, gy, r, c, a) => this.shines.push([gx, gy, r, c, a]),
      glow: (gx, gy, r, c) => this.lights.push([gx, gy, r, c]),
      bloom: (gx, gy, r, c) => this.blooms.push([gx, gy, r, c]),
    }
  }

  draw() {
    if (!this.layout || !this.state) return
    const { g, top, theme, layout: L, t } = this
    const s = this.size.scale
    if (!this.painted) this.paintRooms()
    // Signs change slowly: unless somebody walks, every third picture is enough for them
    const signs = this.still() || this.moving() || this.pops.length > 0 || this.frame % 3 === 0 || this.hovered !== this.lastHovered || this.bubbles.some((b) => this.t - b.from < 0.3 || b.until - this.t < 0.3)
    this.lastHovered = this.hovered
    for (const p of signs ? [g, top] : [g]) {
      p.ctx.setTransform(1, 0, 0, 1, 0, 0)
      p.ctx.clearRect(0, 0, p.ctx.canvas.width, p.ctx.canvas.height)
      p.ctx.setTransform(s, 0, 0, s, 0, 0)
    }
    this.lights = []
    this.blooms = []
    this.shines = []
    this.labels = []
    this.drawShelf()
    theme.ambient?.(this.kit(0, 0, t), L)
    const things = []
    const add = (y, draw) => things.push([y, draw])

    const M = L.machine
    add(M.y + 68, () => {
      const jolt = this.still() ? 0 : (theme.jolt?.(this.rig, t, this.heat) ?? 0)
      this.album.put(g.ctx, 'machine', M.x + jolt, M.y, 76, 70, theme.machine, 48)
      theme.machineFx(this.kit(M.x + jolt, M.y, t), Boolean(this.state.machine?.holder), this.heat, this.rig)
    })
    for (const c of this.crates ?? []) add(c.spot.y, () => this.drawCrate(c))

    const B = L.lounge
    for (const sofa of B.sofas) {
      this.lights.push([sofa.x + 29, sofa.y + 4, 48, theme.lamp])
      add(sofa.y + 12, () => this.album.put(g.ctx, 'sofa', sofa.x, sofa.y, 58, 22, theme.sofa))
    }
    const busy = [...this.actors.values()].some((a) => a.delivered && this.t - a.delivered < 5)
    theme.deliveryFx(this.kit(B.delivery.x, B.delivery.y, t), busy)
    add(this.cat.y, () => this.drawCat())
    if (this.critter) add(this.critter.y, () => g.inked(0.8, () => theme.critter(this.kit(this.critter.x, this.critter.y, t), this.critter.dir)))

    for (const [cid, area] of L.areas) {
      const slots = this.slots.get(cid) ?? []
      area.desks.forEach((d, i) => add(d.y + 12, () => this.drawDesk(d, slots[i] && this.actors.get(slots[i]), i)))
      add(area.balcony.y + 40, () => this.drawRail(area))
    }
    for (const a of this.actors.values()) if (a.data) add(a.boss && a.place?.roam && !a.path.length ? a.y - 12 : a.y, () => this.drawActor(a))
    if (this.shift && !this.shift.who) add(M.y + 70 + this.shift.y, () => this.drawHelper())
    things.sort((p, q) => p[0] - q[0])
    for (const [, draw] of things) draw()
    for (const [x, y, r, color, a] of this.shines) g.alpha(a, () => g.ctx.drawImage(this.glowImage(color), x - r, y - r, r * 2, r * 2))
    for (const p of this.sparks) this.drawSpark(p)

    if (this.shift) this.lights.push([M.x + this.shift.x, M.y + 54 + this.shift.y, 30, theme.lamp])
    this.drawLight(signs)
    if (!signs) return
    this.drawSigns()
    for (const draw of this.labels) draw()
    if (!this.hovered) for (const b of this.bubbles) this.drawBubble(b)
    this.drawPops()
    this.drawMarks()
    if (this.empty()) this.drawEmpty()
  }

  empty = () => !awake(this.state.controls)

  drawSpark(p) {
    const { g } = this
    if (p.kind === 'smoke') g.alpha(Math.min(0.5, p.life * 0.28), () => g.dot(p.x, p.y, (2 + (2.6 - p.life) * 2.1) * p.size, p.c))
    else if (p.kind === 'paper') {
      g.ctx.save()
      g.ctx.translate(p.x, p.y)
      g.ctx.rotate(p.turn)
      g.alpha(Math.min(1, p.life * 2), () => g.box(-1.1, -0.7 * Math.abs(Math.cos(p.turn * 1.7)) - 0.2, 2.2, 1.4 * Math.abs(Math.cos(p.turn * 1.7)) + 0.4, 0.4, p.c))
      g.ctx.restore()
    } else if (p.kind === 'coal') g.inked(0.5, () => g.dot(p.x, p.y, 1.5, p.c))
    else if (p.kind === 'fish') {
      g.ctx.save()
      g.ctx.translate(p.x, p.y)
      g.ctx.rotate(p.turn)
      g.inked(0.8, () => g.shape((q) => { q.moveTo(-4, 0); q.lineTo(-9, -3.6); q.lineTo(-9, 3.6) }, '#3f94d8').oval(0.6, 0, 6.6, 3.3, p.c))
      g.ctx.restore()
    } else if (p.kind === 'drop') g.inked(0.5, () => g.oval(p.x, p.y, 1.3, 1.8, p.c))
    else g.alpha(Math.min(1, p.life * 4), () => g.line([p.x, p.y, p.x - p.vx * 0.03, p.y - p.vy * 0.03], 0.7, p.c))
  }

  /* ── The rooms, painted once ── */

  paintRooms() {
    this.painted = true
    const { layout: L, theme } = this
    const c = this.layers.rooms
    const g = pen(c.getContext('2d'))
    g.ink = 0
    const s = this.size.scale
    g.ctx.setTransform(s, 0, 0, s, 0, 0)
    const day = 1 - sky(this.hour()).night
    for (const r of L.rooms) {
      const y = r.y + r.wall
      theme.floor(g, r.x, y, r.w, r.h - r.wall)
      theme.wall(g, r.x, r.y, r.w, r.wall)
      g.box(r.x, y, r.w, 9, 0, g.fade(y, y + 9, 'rgba(60, 44, 70, 0.26)', 'rgba(60, 44, 70, 0)'))
      if (r.kind === 'area') this.paintArea(g, r, L.areas.get(r.id), day)
      if (r.kind === 'machine') this.paintMachineRoom(g, r, L.machine)
      if (r.kind === 'lounge') this.paintLounge(g, L.lounge)
    }
    for (const r of L.rooms) {
      if (r.x > 0) g.lifted(3, 0, () => g.inked(INK_WIDTH, () => g.box(r.x - 2.8, r.y - 2, 5.6, r.wall + 7, [0, 0, 2.4, 2.4], g.across(r.x - 2.4, r.x + 2.4, ...theme.paint.column))))
      // The floor of the storey above
      if (r.y > 0) g.box(r.x, r.y - 9, r.w, 7, 0, g.fade(r.y - 9, r.y - 2, 'rgba(60, 44, 70, 0)', 'rgba(60, 44, 70, 0.12)')).box(r.x, r.y - 3, r.w, 6, 0, INK).box(r.x, r.y - 2.2, r.w, 4.4, 0, theme.paint.shelf[0]).box(r.x, r.y - 2, r.w, 1.2, 0, '#ffe0a8').box(r.x, r.y + 0.9, r.w, 1.3, 0, theme.paint.shelf[1]).box(r.x, r.y + 2, r.w, 3, 0, g.fade(r.y + 2, r.y + 5, 'rgba(60, 44, 70, 0.22)', 'rgba(60, 44, 70, 0)'))
    }
    for (const a of L.arches) {
      const bottom = a.y + a.h
      g.inked(INK_WIDTH, () => g.box(a.x - 2.6, a.y + 5, 25.2, a.h - 5, [12, 12, 0, 0], theme.paint.column[0]))
      g.inside((p) => p.roundRect(a.x, a.y + 7.6, 20, a.h - 7, [10, 10, 0, 0]), () => {
        theme.floor(g, a.x, a.y + 6, 20, a.h - 4)
        g.box(a.x, a.y, 20, a.h + 2, 0, g.fade(a.y + 6, bottom, theme.paint.arch, clear(theme.paint.arch, 0.1)))
      })
    }
  }

  paintArea(g, r, area, day) {
    const { theme } = this
    const { balcony: b } = area
    // Mats under the lines of desks
    const d0 = area.desks[0]
    const d1 = area.desks.at(-1)
const mat = [d0.x - 27, d0.y - 3, d1.x - d0.x + 54, d1.y - d0.y + 27, 7]
    g.box(...mat, theme.paint.mat)
    g.ctx.strokeStyle = '#fff8dc'
    g.ctx.lineWidth = 1.6
    g.ctx.beginPath()
    g.ctx.roundRect(...mat)
    g.ctx.stroke()
    let n = 0
    ;[[r.x + (r.arch ? 32 : 7), b.x - 7], [b.stair + 15, r.x + r.w - 7]].forEach(([from, to], side) => {
      let x = from + Math.max(0, ((to - from) % 37) >> 1)
      for (; x + 27 <= to; n++) {
        if ((n + side) % 2 === 0) {
          this.paintWindow(g, x, r.y + 15, 26, 30, day)
          x += 37
        } else {
          const [w, draw] = theme.decor[(n >> 1) % theme.decor.length]
          if (x + w <= to) g.inked(INK_WIDTH, () => this.moved(g, x, r.y + 16.5, draw))
          x += w + 9
        }
      }
    })
    // Mission control's room behind glass
    const p = theme.room
    g.inked(INK_WIDTH, () => g.lifted(3, 1.5, () => g.box(b.x - 2.4, b.y - 2, b.w + 4.8, b.h + 3, [6, 6, 2, 2], theme.paint.column[0])))
    g.box(b.x, b.y, b.w, b.h, [4.4, 4.4, 0, 0], g.fade(b.y, b.y + b.h, ...p.back))
    const screen = (x, y) => g.inked(0.8, () => g.box(x, y, 15, 10.6, 1.8, '#22386e')).gloss(x + 1.2, y + 1, 12.6, 3.4, 1, 0.35)
    screen(b.x + 4, b.y + 5)
    g.ctx.lineJoin = 'round'
    g.line([b.x + 6.4, b.y + 12.4, b.x + 9.4, b.y + 9.6, b.x + 12.2, b.y + 11.4, b.x + 16.4, b.y + 7.8], 0.9, '#7fe0b0')
    screen(b.x + b.w - 19, b.y + 5)
    for (const [i, h, c] of [[0, 3, '#f3b83a'], [1, 5.6, '#ec76ab'], [2, 4.2, '#f3b83a'], [3, 6.6, '#ec76ab']]) g.box(b.x + b.w - 16.6 + i * 2.8, b.y + 13.4 - h, 1.8, h, 0.6, c)
    g.box(b.x, b.y + b.h - 5, b.w, 5, 0, p.floor)
    // A ladder
    const low = r.y + r.wall + 2
    const high = b.y + b.h - 4
    for (let y1 = high + 1.6; y1 < low - 1; y1 += 3.4) g.inked(0.7, () => g.box(b.stair, y1, 9.6, 2, 0.7, theme.paint.rung))
    for (const x1 of [b.stair - 0.6, b.stair + 8.8]) g.inked(0.7, () => g.box(x1 - 0.2, high - 5, 2.2, low - high + 5, 1, p.rail))
  }

  moved(g, x, y, draw) {
    g.ctx.save()
    g.ctx.translate(x, y)
    draw(g)
    g.ctx.restore()
  }

  paintWindow(g, x, y, w, h, day) {
    const { theme } = this
    const s = sky(this.hour())
    const pane = theme.pane ?? arched
    g.inked(INK_WIDTH, () => g.lifted(2, 1, () => g.shape((p) => pane(p, x - 2, y - 2, w + 4, h + 4, 2), theme.frame)))
    g.inside((p) => pane(p, x, y, w, h, 0), () => {
      g.box(x, y, w, h, 0, g.fade(y, y + h, s.top, s.low))
      const sx = x + 5 + s.sun * (w - 10)
      const sy = y + 17 - Math.sin(s.sun * Math.PI) * 10
      if (s.night > 0.5) {
        for (const [i, j, r] of [[4, 8, 0.4], [10, 5, 0.3], [8, 14, 0.35], [15, 11, 0.3], [22, 13, 0.4]]) g.dot(x + i, y + j, r, '#fff6d8')
        g.dot(x + 18, y + 8, 6, clear('#fff3c4', 0.16)).dot(x + 18, y + 8, 3.1, '#fff3cf').dot(x + 19.6, y + 7.2, 2.5, blend(s.top, s.low, 0.25))
      } else {
        g.dot(sx, sy, 7, clear('#fff4c0', 0.35)).dot(sx, sy, 3.2, '#fff4c8')
        g.alpha(0.75, () => g.oval(x + 7, y + 14, 4.6, 1.7, '#ffffff').oval(x + 10, y + 12.8, 3.2, 1.8, '#ffffff').oval(x + 21, y + 19, 4, 1.4, '#ffffff'))
      }
      const o = theme.outside
      const dim = (c) => blend(c, s.top, s.night * 0.62)
      g.oval(x + 5, y + h, 15, 9, dim(o.far)).oval(x + 23, y + h + 1, 13, 8, dim(o.far))
      for (const [i, bw, bh] of [[3, 6, 9], [16, 7, 12]]) {
        g.box(x + i, y + h - bh, bw, bh, [1, 1, 0, 0], dim(o.roof))
        for (const k of [2, 5]) for (const m of [1.2, 3.8]) g.box(x + i + m, y + h - bh + k, 1.2, 1.6, 0.3, s.night > 0.3 ? '#ffdc8a' : clear('#ffffff', 0.55))
      }
      g.oval(x + 11, y + h + 2.4, 10, 5, dim(o.hill)).oval(x + 26, y + h + 2, 7, 5, dim(shade(o.hill, -0.08)))
      g.alpha(0.18, () => g.shape((c) => { c.moveTo(x + 2, y + h); c.lineTo(x + 14, y); c.lineTo(x + 20, y); c.lineTo(x + 8, y + h) }, '#ffffff'))
    })
    g.box(x + w / 2 - 0.6, y, 1.2, h, 0, theme.frame).box(x, y + h * 0.48, w, 1.2, 0, theme.frame)
    g.inked(INK_WIDTH, () => g.box(x - 3.4, y + h + 1, w + 6.8, 3, 1.2, theme.paint.shelf[0]))
    theme.curtain?.(g, x, y, w, h)
    // Sunlight on the floor
    if (day > 0.2) {
      const fy = y + 53
      g.alpha(0.34 * day, () => g.shape((c) => { c.moveTo(x + 4, fy); c.lineTo(x + w + 4, fy); c.lineTo(x + w + 22, fy + 42); c.lineTo(x + 18, fy + 42); c.closePath() }, g.fade(fy, fy + 42, 'rgba(255, 250, 225, 0)', 'rgba(255, 250, 225, 0.95)', 'rgba(255, 250, 225, 0.4)', 'rgba(255, 250, 225, 0)')))
    }
  }

  paintMachineRoom(g, r, M) {
    const y = M.queueY + 15 + (this.layout.narrow ? 2 : 0)
    g.box(M.x - 5, M.y + 57, r.x + r.w - M.x + 1, 16, 8, this.theme.paint.mat)
    for (let x = r.x + 10; x < r.x + r.w - 8; x += 9) g.box(x, y, 5, 1.1, 0.55, this.theme.paint.dash)
  }

  paintLounge(g, B) {
    const { theme } = this
    g.inked(INK_WIDTH, () => {
      this.moved(g, B.door.x, B.door.y, theme.door)
      this.moved(g, B.delivery.x, B.delivery.y, theme.delivery)
    })
    const b = B.board
    if (theme.board) theme.board(g, b, B.room)
    else this.woodenBoard(g, b, B.room)
    this.paintShelf(g, B)
  }

  /** A wooden sign on two chains. */
  woodenBoard(g, b, room) {
    const { theme } = this
    for (const x of [b.x + 10, b.x + b.w - 10]) for (let y = room.y + 5; y < b.y - 1; y += 2.4) g.ring(x, y, 1.1, 0.8, INK)
    g.inked(INK_WIDTH, () => g.lifted(2, 1.4, () => g.box(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 4.6, '#8a4f1c')).box(b.x, b.y, b.w, b.h, 3, theme.paint.board[0]))
    for (let j = 1; j < 3; j++) g.box(b.x + 0.5, b.y + (b.h * j) / 3, b.w - 1, 0.6, 0, '#7a4517')
    g.grain(b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#6e3c10', 5).gloss(b.x + 2, b.y + 0.8, b.w - 4, 2.4, 1.2, 0.35)
    for (const [x, y] of [[2.6, 2.6], [b.w - 2.6, 2.6], [2.6, b.h - 2.6], [b.w - 2.6, b.h - 2.6]]) g.dot(b.x + x, b.y + y, 1.3, '#5a3310').dot(b.x + x - 0.2, b.y + y - 0.2, 0.9, '#ffe08a')
  }

  paintShelf(g, B) {
    const { theme } = this
    const s = B.shelf
    for (const j of [18.6, 35.6]) g.inked(INK_WIDTH, () => g.lifted(1.6, 1.2, () => g.box(s.x, s.y + j, s.w, 3.6, 1.2, theme.paint.shelf[0]))).gloss(s.x + 1, s.y + j + 0.5, s.w - 2, 0.9, 0.4, 0.7)
    for (const f of B.sofas) g.oval(f.x + 29, f.y + 23, 38, 7, clear(theme.paint.rug, 0.17)).oval(f.x + 29, f.y + 23, 33, 5.6, clear(theme.paint.rug, 0.14))
  }

  /* ── Furniture ── */

  drawRail(area) {
    const { g, theme } = this
    const b = area.balcony
    const y = b.y + b.h - 11
    this.album.put(g.ctx, `rail|${b.w}`, b.x, y, b.w, 13, (q) => {
      q.box(-1, 1, b.w + 2, 9, 1, 'rgba(214, 240, 240, 0.5)')
      q.alpha(0.55, () => { for (let i = 8; i < b.w - 8; i += 22) q.shape((c) => { c.moveTo(i, 9.6); c.lineTo(i + 6, 1.4); c.lineTo(i + 9, 1.4); c.lineTo(i + 3, 9.6) }, 'rgba(255, 255, 255, 0.6)') })
      q.box(-2, -0.8, b.w + 4, 2.2, 1.1, theme.room.rail)
      for (let i = 0; i <= 3; i++) q.box((i * (b.w - 1.2)) / 3, 0, 1.2, 10, 0.4, theme.room.rail)
      q.lifted(2, 1, () => q.box(-3, 9.6, b.w + 6, 3.4, 1.4, theme.frame))
    })
    this.lights.push([b.x + b.w / 2, b.y + 20, 46, theme.lamp])
  }

  drawDesk(d, a, n) {
    const { g, theme } = this
    const x = d.x - 23
    const y = d.y - 8
    // A place nobody has: other things, or a desk under a dust sheet; no thing twice in eight places
    const thing = [0, 1, -1, 2, 3, 4, -1, 5][(n + d.area * 3) % 8]
    if (!a && thing >= 0) {
      this.album.put(g.ctx, `things|${thing}`, x, d.y - 21, 46, 34, theme.things[thing])
      return
    }
    this.album.put(g.ctx, 'bench', x, y, 46, 21, theme.bench)
    if (!a) {
      this.album.put(g.ctx, 'sheet', x, y, 46, 12, (q) => q.lifted(1.6, 0.6, () => q.shape((c) => {
        c.moveTo(0, 3)
        c.quadraticCurveTo(0, -1.6, 4, -1.6)
        c.lineTo(42, -1.6)
        c.quadraticCurveTo(46, -1.6, 46, 3)
        c.lineTo(46, 10)
        for (let i = 0; i < 5; i++) c.quadraticCurveTo(46 - i * 9.2 - 4.6, 14, 46 - (i + 1) * 9.2, 10)
        c.closePath()
      }, q.down(-2, 12, ...theme.paint.sheet))))
      return
    }
    this.album.put(g.ctx, 'props', x, y, 46, 12, theme.props, 14)
    const here = a.place === d && !a.path.length
    if (here) this.lights.push([x + theme.lampSpot[0] + 6, y + theme.lampSpot[1] + 6, 30, theme.lamp])
    this.lights.push([d.x, d.y - 10, here ? 40 : 20, theme.lamp])
    const w = a.data
    if (here && a.tool > 0.05) {
      g.ink = 0.8
      theme.work(this.kit(d.x, d.y, this.t + a.phase, { state: w.state, accent: a.look.accent, tool: a.tool, hand: [d.x + a.pose.rx, d.y + a.pose.ry + a.pose.bob], hand0: [d.x + a.pose.lx, d.y + a.pose.ly + a.pose.bob] }))
      g.ink = 0
      if (w.state === 'stuck' && this.kit(0, 0, 0).every(1.6)) this.kit(0, 0, 0).smoke(d.x + 9, d.y - 10, '#6b6480', 0.55)
    }
    this.labels.push(() => {
      const { top } = this
      const text = w.issues?.length ? `#${w.issues[0].number}${w.issues.length > 1 ? '+' : ''}` : w.helper ? 'errand' : fit(w.project || 'task', 34, this.type(5.6), 700)
      const size = this.type(5.6)
      const c = a.look.accent
      const pw = Math.max(25, measure(text, size, 700) + 8)
      this.pill(d.x - pw / 2, y + 8.6, pw, 9.6, c)
      drawText(top.ctx, text, d.x, y + 13.6, '#ffffff', { size, weight: 700, align: 'center', edge: shade(c, -0.62), width: 0.7 })
      const lamp = LAMPS[w.state] ?? '#3ddc5a'
      top.dot(x + 41, y + 13.4, 2.9, INK).dot(x + 41, y + 13.4, 2.1, lamp).oval(x + 40.5, y + 12.6, 0.9, 0.6, 'rgba(255, 255, 255, 0.85)')
      this.chip(w.name, d.x, y + 26.4, d.cw - 4)
    })
  }

  /** A glossy pill, as on a button. */
  pill(x, y, w, h, color) {
    const { top: g } = this
    g.box(x - 0.9, y - 0.9, w + 1.8, h + 1.8, h / 2 + 0.9, shade(color, -0.72)).box(x, y, w, h, h / 2, shade(color, -0.12)).box(x, y, w, h * 0.86, h * 0.43, color)
    g.gloss(x + 1.4, y + 0.6, w - 2.8, h * 0.42, h * 0.21, 0.8)
  }

  /** A name on a light tag, centred. */
  chip(text, x, y, most = 60, strong = false) {
    const { top } = this
    const size = this.type(4.7)
    const t = fit(text, most - 5, size, 600)
    const w = measure(t, size, 600) + 5
    const h = size + 2.6
    top.box(x - w / 2 - 0.8, y - h / 2 - 0.8, w + 1.6, h + 1.6, h / 2 + 0.8, INK).box(x - w / 2, y - h / 2, w, h, h / 2, strong ? '#ffe08a' : '#ffffff')
    drawText(top.ctx, t, x, y + 0.1, INK, { size, weight: 600, align: 'center' })
  }

  drawCrate({ spot, job, actor, low }) {
    const { g, theme } = this
    const c = actor?.look.accent ?? '#b8bfcc'
    g.oval(spot.x, spot.y, 7, 1.6, clear('#33264a', 0.18))
    this.album.put(g.ctx, `parcel|${c}`, spot.x - 6, spot.y - 9.4, 12, 9.4, (q) => theme.parcel(q, c))
    this.labels.push(() => {
      const w = actor?.data
      const text = !actor ? 'other' : actor.boss ? 'boss' : w.issues?.length ? `#${w.issues[0].number}` : w.name
      this.chip(text, spot.x, spot.y + 6 + (spot.tight && low ? 8 : 0), spot.tight ? 24 : 30)
    })
  }

  /** One piece on the shelf for each task done today. */
  drawShelf() {
    const { theme } = this
    const s = this.layout.lounge.shelf
    const midnight = new Date().setHours(0, 0, 0, 0)
    const done = this.state.controls.flatMap((c) => c.workers).filter((w) => w.state === 'finished' && !w.helper && w.finishedAt >= midnight).sort((p, q) => p.finishedAt - q.finishedAt)
    const per = Math.floor((s.w - 4) / 14.5)
    this.shelfFree = done.length <= per
    done.slice(-per * 2).forEach((w, i) => {
      const c = this.accentOf(w)
      this.album.put(this.g.ctx, `trophy|${c}`, s.x + 4 + (i % per) * 14.5, s.y + (i < per ? 7.6 : 24.6), 11, 11, (q) => theme.trophy(q, c))
    })
  }

  /* ── The living ── */

  drawActor(a) {
    const { g, theme } = this
    const x = a.x + (a.path.length ? 0 : (a.shift ?? 0))
    const p = a.pose
    a.drawX = x
    if (!(p.sit > 0.5)) footShadow(g, x, a.y, 1 - p.hop * 0.06)
    const wear = theme.outfit(a.look, a.boss)
    const stoking = this.shift?.who === a
    wear.walking = a.path.length > 0 || (stoking && this.shift.step?.name === 'go') || (a.boss && Math.abs(p.turn) > 0.6 && a.data.state !== 'machine')
    const t = this.t + a.phase
    g.ctx.save()
    g.ctx.translate(x, a.y)
    const dir = p.turn < -0.4 ? -1 : p.turn > 0.4 ? 1 : 0
    const parcel = () => this.album.put(g.ctx, `parcel|${a.look.accent}`, 0, 0, 12, 9.4, (q) => theme.parcel(q, a.look.accent))
    const carry = (draw) => {
      g.ctx.save()
      g.ctx.translate(dir * 7 - 6, -16.4 + p.bob)
      draw()
      g.ctx.restore()
    }
    if (a.item === 'parcel' && p.back > 0.5) carry(parcel)
    drawPerson(g, a.look, wear, p)
    if (a.item === 'parcel' && p.back <= 0.5) carry(parcel)
    if (stoking) this.drawHeld(p)
    g.ink = 0.8
    if (a.item === 'sheet')
      g.alpha(a.tool, () => {
        g.ctx.translate(p.turn * 2, -10.6 + p.bob + (1 - a.tool) * 4)
        g.ctx.rotate(Math.sin(t * 0.9) * 0.03)
        theme.sheet(g, t)
        for (const s of [-1, 1]) g.dot(s * 7.6, 0.6, 1.6, a.look.skin)
      })
    if (a.item === 'mug') {
      g.ctx.translate(p.rx + 0.6, p.ry + p.bob - 1.2)
      theme.mug(g)
      if (this.kit(0, 0, 0).every(0.5)) this.kit(0, 0, 0).smoke(x + p.rx, a.y + p.ry - 4, '#ffffff', 0.4)
    }
    g.ink = 0.7
    if (a.item === 'watch') g.box(p.lx - 1.9, p.ly + p.bob - 1.6, 3.8, 3.2, 1, '#ffc02e').plain(() => g.dot(p.lx, p.ly + p.bob, 1.1, '#ffffff'))
    if (a.item === 'pad') g.box(p.lx - 1.4, p.ly + p.bob - 3, 8.4, 5.4, 0.8, '#ffffff').plain(() => { for (let i = 0; i < 2; i++) g.box(p.lx, p.ly + p.bob - 1.8 + i * 1.7, 5.4 - i * 2, 0.7, 0.3, '#2f8cf0') }).line([p.rx, p.ry + p.bob, p.rx + 1.6, p.ry + p.bob - 3.4], 1.1, '#ffc02e')
    if (a.item === 'wrench') g.line([p.rx, p.ry + p.bob, p.rx + 3.4, p.ry + p.bob - 6], 1.5, '#a9bdd8').dot(p.rx + 3.8, p.ry + p.bob - 6.8, 2, '#a9bdd8')
    if (a.item === 'ticket') g.box(p.rx - 1, p.ry + p.bob - 5.4, 6.4, 4.6, 0.9, '#ffffff').box(p.rx - 1, p.ry + p.bob - 5.4, 1.9, 4.6, [0.9, 0, 0, 0.9], a.look.accent)
    g.ctx.restore()
    g.ink = 0

    if (a.boss || a.path.length) return
    const s = a.data.state
    this.labels.push(() => {
      if (s === 'queueing') this.chip(a.data.issues?.length ? `#${a.data.issues[0].number}` : a.data.name, x, a.y + 6, a.place?.tight ? 24 : 30)
      if (this.bubbles.some((b) => b.id === a.id) && !this.hovered) return
      this.badge(s, x + 14.5, a.y - 27, t, a.tool)
    })
  }

  /** A small sign beside the head: thinking, waiting, stuck. */
  badge(state, x, y, t, grown) {
    const { top: g } = this
    if (!['thinking', 'waiting', 'stuck'].includes(state)) return
    const k = Math.min(1, grown * 1.2)
    g.ctx.save()
    g.ctx.translate(x, y + Math.sin(t * 2) * 0.5)
    g.ctx.scale(k, k)
    const pop = 1 + Math.sin(t * 5) * 0.05
    g.ctx.scale(pop, 2 - pop)
    if (state === 'thinking') {
      // A cloud; now and then the bulb lights up
      const idea = t % 9 > 7.2
      const cloud = (e) => g.dot(-2.4, 0.6, 4 + e, e ? INK : '#ffffff').dot(2.4, -1.6, 4.9 + e, e ? INK : '#ffffff').dot(7.6, 0.4, 4.2 + e, e ? INK : '#ffffff').dot(2.6, 2.4, 3.8 + e, e ? INK : '#ffffff').dot(-5.4, 6.4, 1.4 + e, e ? INK : '#ffffff').dot(-7.4, 9, 0.8 + e, e ? INK : '#ffffff')
      cloud(0.9)
      cloud(0)
      if (idea) g.dot(2.6, -1.4, 5, 'rgba(255, 214, 60, 0.45)').inked(0.6, () => g.box(1.2, 1, 2.8, 2.6, 0.7, '#9db0c8').dot(2.6, -1.4, 3, '#ffd23c')).dot(1.7, -2.4, 0.8, '#ffffff')
      else for (let i = 0; i < 3; i++) { const u = Math.max(0, Math.sin(t * 4 - i * 0.9)); g.dot(-1.6 + i * 4.2, 0.2 - u * 1.4, 1.35, blend('#b7b0cc', '#2f8cf0', u)) }
    } else if (state === 'waiting') {
      // An alarm clock with its two bells
      const a = t * 1.1
      g.inked(0.8, () => {
        for (const s of [-1, 1]) g.dot(s * 3.6, -4.6, 1.9, '#ffc02e').line([s * 3, 4, s * 4.4, 5.8], 1.3, '#ffc02e')
        g.dot(0, 0, 5.6, '#ff8420').dot(0, 0, 4.1, '#ffffff')
      })
      g.line([0, 0, Math.sin(a) * 2.8, -Math.cos(a) * 2.8], 0.9, INK).line([0, 0, Math.sin(a / 12) * 1.9, -Math.cos(a / 12) * 1.9], 0.9, INK).dot(0, 0, 0.7, '#f4483a')
    } else {
      const s = 1 + Math.sin(t * 6) * 0.08
      g.ctx.scale(s, s)
      const burst = (r, color) => g.shape((p) => { for (let i = 0; i < 20; i++) { const q = i % 2 ? r * 0.76 : r; const u = (i / 20) * Math.PI * 2 + 0.1; p.lineTo(Math.cos(u) * q, Math.sin(u) * q) } }, color)
      burst(8.2, INK)
      burst(7, '#ffd23c')
      g.dot(0, 0, 4.7, '#f4371f').box(-0.95, -3.3, 1.9, 4.1, 0.9, '#ffffff').dot(0, 2.4, 1.1, '#ffffff')
    }
    g.ctx.restore()
    if (state === 'stuck') {
      const f = (t * 0.8) % 1
      g.alpha(1 - f, () => g.oval(x - 21, y + 1 + f * 6, 1, 1.5, '#6cc3ee'))
    }
  }

  drawHeld(p) {
    const s = this.shift
    if (s.held === 'mug') {
      this.g.ctx.save()
      this.g.ctx.translate(p.rx + 0.6, p.ry + p.bob - 1.2)
      this.g.inked(0.7, () => this.theme.mug(this.g))
      this.g.ctx.restore()
    } else drawTool(this.g, s.held, s.load, p, s.dir, s.step?.name, this.t, this.theme)
  }

  /** The robot, when nobody stands at a machine that runs. */
  drawHelper() {
    const s = this.shift
    const { g } = this
    const M = this.layout.machine
    this.helper ??= { ...REST }
    const to = s.pose({ eyes: this.t % 3.3 < 0.12 ? 0 : 1, bob: 0, tilt: 0 })
    ease(this.helper, to, this.still() ? 1 : 0.35)
    this.helper.eyes = to.eyes
    this.helper.item = to.item
    g.ctx.save()
    g.ctx.translate(M.x + s.x, M.y + 70 + s.y)
    footShadow(g, 0, 0, 0.95)
    if (this.theme.helper) this.theme.helper(g, this.helper, this.t, drawRobot)
    else drawRobot(g, this.helper)
    this.drawHeld(this.helper)
    g.ctx.restore()
  }

  /** Stars that fly up when something went well. */
  drawPops() {
    const { top: g, t } = this
    this.pops = this.pops.filter((p) => t - p.from < 1.5)
    for (const p of this.pops.filter((q) => q.kind === 'heart')) {
      const f = (t - p.from) / 1.5
      const r = 4.6 * Math.min(1, f * 6)
      const [hx, hy] = [p.x + Math.sin(f * 7) * 2.4, p.y - f * 17]
      g.alpha(Math.min(1, (1 - f) * 4), () => { for (const [e, c] of [[1.3, INK], [0, '#ff4f86']]) g.shape((q) => { q.moveTo(hx, hy + r + e); q.bezierCurveTo(hx - r * 1.9 - e, hy - r * 0.3, hx - r * 0.9 - e * 0.6, hy - r * 1.4 - e, hx, hy - r * 0.35 - e * 0.4); q.bezierCurveTo(hx + r * 0.9 + e * 0.6, hy - r * 1.4 - e, hx + r * 1.9 + e, hy - r * 0.3, hx, hy + r + e) }, c) }).alpha(0.8 * (1 - f), () => g.oval(hx - r * 0.5, hy - r * 0.4, r * 0.24, r * 0.16, '#ffffff', -0.6))
    }
    for (const p of this.pops.filter((q) => q.kind !== 'heart')) {
      const f = (t - p.from) / 1.5
      const r = 6 * Math.min(1, f * 7) * (1 + Math.max(0, 0.3 - f) * 1.2)
      g.ctx.save()
      g.ctx.translate(p.x, p.y - smooth(f) * 16)
      g.ctx.rotate(Math.sin(f * 9) * 0.25)
      g.alpha(Math.min(1, (1 - f) * 4), () => {
        for (const [e, c] of [[1.5, INK], [0, '#ffd23c']]) g.shape((q) => { for (let i = 0; i < 10; i++) { const u = (i / 10) * Math.PI * 2 - Math.PI / 2; const d = (i % 2 ? r * 0.48 : r) + e; q.lineTo(Math.cos(u) * d, Math.sin(u) * d) } }, c)
        g.oval(-r * 0.2, -r * 0.3, r * 0.26, r * 0.16, 'rgba(255, 255, 255, 0.9)', -0.5)
        if (p.text) drawText(g.ctx, p.text, r + 2, 0, '#ffffff', { size: this.type(6), weight: 700, edge: INK, width: 1 })
      })
      g.ctx.restore()
    }
  }

  drawCat() {
    const c = this.cat
    const { g, t } = this
    g.ink = 0.8
    const fur = '#f2a65a'
    const dark = '#d9833a'
    g.ctx.save()
    g.ctx.translate(c.x, c.y)
    g.oval(0, 0, 8, 1.6, clear('#33264a', 0.18))
    g.ctx.translate(0, -(c.hop ?? 0))
    g.ctx.scale(c.dir, 1)
    const head = (x, y, shut) => {
      for (const s of [-1, 1]) g.shape((p) => { p.moveTo(x + s * 0.8, y - 2.8); p.lineTo(x + s * 3.3, y - 5.6); p.lineTo(x + s * 3.6, y - 1.4); p.closePath() }, fur)
      g.oval(x, y, 4.1, 3.6, fur).oval(x + 0.8, y + 1.5, 2, 1.4, '#fff1dc')
      for (const s of [-1, 1]) shut ? g.curve(x + 0.6 + s * 1.7 - 0.8, y - 0.2, x + 0.6 + s * 1.7, y + 0.7, x + 0.6 + s * 1.7 + 0.8, y - 0.2, 0.5, INK) : g.oval(x + 0.6 + s * 1.7, y - 0.2, 0.55, 0.85, INK)
      g.oval(x + 0.8, y + 0.9, 0.5, 0.35, '#e0707a')
      g.line([x - 1, y - 3.4, x - 1, y - 2.2], 0.6, dark).line([x + 0.4, y - 3.6, x + 0.4, y - 2.3], 0.6, dark)
    }
    if (c.mode === 'sleep') {
      const b = Math.sin(t * 1.6) * 0.3
      g.oval(-1.4, -3.6 - b / 2, 7.4, 3.8 + b, fur).curve(-8, -2, -5, 0.4, 2, -0.6, 2.1, dark)
      g.line([-4, -6.6 - b, -3.4, -4.6], 0.8, dark).line([-1, -7 - b, -0.6, -4.8], 0.8, dark)
      head(5, -3.4, true)
    } else if (c.mode === 'sit') {
      g.curve(-4, -1.4, -9, -1.6, -8.4, -5.4 + Math.sin(t * 2) * 1.4, 1.8, dark)
      g.oval(-0.6, -4.2, 4.2, 4.6, fur).oval(1.2, -3, 2, 3, '#fff1dc').line([1.4, -3, 1.6, -0.6], 1.6, fur)
      head(1.6, -10.2, t % 4 < 0.18)
    } else {
      const s = Math.sin(t * (c.mode === 'chase' ? 22 : 10)) * (c.mode === 'chase' ? 3 : 2)
      for (const [x, k] of [[-4.6, 1], [-2.8, -1], [2.6, 1], [4.2, -1]]) g.line([x, -3.6, x + s * k * 0.7, -0.6], 1.6, k > 0 ? fur : dark)
      g.curve(-6, -5.6, -10, -7, -9.6, -11 + s * 0.4, 1.8, dark)
      g.oval(-0.6, -5.2, 6.4, 2.9, fur).line([-2.4, -7.8, -2, -5.8], 0.8, dark).line([0.4, -7.9, 0.8, -5.9], 0.8, dark)
      head(6.4, -7.6, false)
    }
    g.ctx.restore()
    g.ink = 0
    if (c.mode === 'sleep') {
      const z = (t * 0.45) % 1
      this.labels.push(() => this.top.alpha(Math.sin(z * Math.PI) * 0.9, () => drawText(this.top.ctx, 'Z', c.x + c.dir * 7 + z * 4, c.y - 9 - z * 8, '#ffffff', { size: 4 + z * 2.6, weight: 700, edge: INK, width: 0.8 })))
    }
  }

  /* ── Light ── */

  drawLight(signs) {
    const el = this.layers.light
    const n = sky(this.hour()).night
    const empty = this.empty()
    const dark = Math.max(n, empty ? 0.88 : 0)
    const off = dark < 0.03
    if (el.hidden !== off) el.hidden = off
    if (off) return
    const { theme, layout: L } = this
    const ctx = el.getContext('2d')
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = blend('#ffffff', empty ? shade(theme.night, -0.12) : theme.night, dark)
    ctx.fillRect(0, 0, L.W, L.H)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = dark
    const b = L.lounge.board
    if (empty) this.lights = [[this.cat.x, this.cat.y - 6, 44, theme.lamp]]
    else for (let x = L.lounge.shelf.x + 26; x < L.lounge.shelf.x + L.lounge.shelf.w; x += 56) this.lights.push([x, L.lounge.shelf.y + 16, 36, theme.lamp])
    this.lights.push([b.x + b.w / 2, b.y + 14, 50, theme.lamp], [L.lounge.delivery.x + 23, L.lounge.delivery.y + 20, 34, theme.lamp])
    for (const [x, y, r, c] of this.lights) {
      if (r < 1) continue
      // Light stays in its own row of rooms
      const row = L.lanes.find((l) => y >= l.top && y < l.bottom) ?? { top: 0, bottom: L.H }
      const img = this.glowImage(c)
      const k = 64 / r // the stored light is 128 wide
      const top = Math.max(row.top, y - r)
      const tall = Math.min(row.bottom, y + r) - top
      if (tall > 0) ctx.drawImage(img, 0, (top - y + r) * k, 128, tall * k, x - r, top, r * 2, tall)
    }
    // Fire lights the air as well
    if (signs) for (const [x, y, r, c] of this.blooms) if (r > 1) this.top.alpha(0.3 * n, () => this.top.ctx.drawImage(this.glowImage(c), x - r, y - r, r * 2, r * 2))
  }

  glowImage(color) {
    let c = this.glows.get(color)
    if (c) return c
    c = canvas(128, 128)
    const g = pen(c.getContext('2d'))
    g.box(0, 0, 128, 128, 0, g.round(64, 64, 64, clear(color, 0.5), clear(color, 0.3), clear(color, 0.11), clear(color, 0)))
    this.glows.set(color, c)
    return c
  }

  /* ── Signs: drawn above the light, so that they can always be read ── */

  drawSigns() {
    const { top: g, layout: L, state, theme } = this
    const { ctx } = g
    const b = L.lounge.board
    const n = state.counts
    const rows = [['Working', n.working, '#6cf04e'], ['Waiting', n.waiting, '#ffd23c'], ['Done today', n.done, '#6fd0ff']]
    rows.forEach(([label, v, c], i) => {
      if (L.narrow) {
        const y = b.y + 7.4 + i * 9.8
        drawText(ctx, label, b.x + 6, y, '#fff3d0', { size: this.type(4.8), weight: 600, edge: '#4a2410', width: 0.6 })
        drawText(ctx, String(v), b.x + b.w - 6, y, c, { size: this.type(6.4), weight: 700, align: 'right', edge: INK, width: 0.9 })
      } else {
        const x = b.x + b.w * [0.17, 0.47, 0.8][i]
        drawText(ctx, String(v), x, b.y + 13.6, c, { size: 14, weight: 700, align: 'center', edge: INK, width: 1.2 })
        drawText(ctx, label, x, b.y + 27, '#fff3d0', { size: this.type(4.2), weight: 600, align: 'center', edge: '#4a2410', width: 0.6 })
      }
    })

    const s = L.machine.sign
    const h = state.machine?.holder
    const who = h && this.actors.get(h.owner)
    const label = !state.machine ? 'Cold today' : !h ? 'Free' : who ? (who.boss ? who.data.boss : `${who.data.issues?.length ? `#${who.data.issues[0].number} ` : ''}${who.data.name}`) : 'Somebody'
    const m = state.machine
    const line = m?.queue.length ?? 0
    // Without a lock nobody waits: the others run at the same time.
    const beside = m?.more === undefined ? `${line} in line` : m.more ? `${m.more} more` : ''
    const time = h ? clock(Date.now() - h.since) : ''
    const size = this.type(5)
    const wide = s.w - 14 - measure(time, size, 700)
    this.card(s.x, s.y, s.w, s.h, 4, L.narrow ? 11 : 10.6, h ? (theme.sign ?? '#ff8420') : '#8fa3c4')
    const [y1, y2] = L.narrow ? [s.y + 5.6, s.y + 16.6] : [s.y + 5.4, s.y + 16.6]
    drawText(ctx, theme.machineName, s.x + 5, y1, '#ffffff', { size: size * 1.06, weight: 700, edge: INK, width: 0.7 })
    drawText(ctx, fit(label, wide, size, 500), s.x + 5, y2, h ? INK : MUTED, { size })
    if (time) drawText(ctx, time, s.x + s.w - 5, y2, '#c2501f', { size, weight: 700, align: 'right' })
    if (L.narrow) drawText(ctx, beside, s.x + 5, s.y + 25.4, line ? '#8a4a00' : MUTED, { size })
    else drawText(ctx, beside, s.x + s.w - 5, y1, '#ffffff', { size, weight: 600, align: 'right', edge: INK, width: 0.7 })

    if (this.shelfFree) this.chip(theme.shelfName, L.lounge.shelf.x + L.lounge.shelf.w / 2, L.lounge.shelf.y + 28.4, L.lounge.shelf.w)

    for (const c of state.controls) {
      const area = L.areas.get(c.id)
      if (!area) continue
      const size = this.type(5.3)
      const r = area.room
      const text = fit(c.name, Math.min(area.balcony.stair - r.x - 22, 190), size, 700)
      const w = measure(text, size, 700) + 16
      const mid = area.balcony.x + area.balcony.w / 2 - w / 2
      const x = Math.max(r.x + 4, Math.min(mid, area.balcony.stair + 10 - w))
      g.box(x - 1, r.y + 2, w + 2, 12.6, 3.4, INK).box(x, r.y + 2.8, w, 10.8, 2.6, (theme.plate ?? PLATE)[1]).box(x, r.y + 2.8, w, 9.6, 2.6, (theme.plate ?? PLATE)[0]).gloss(x + 1, r.y + 3.4, w - 2, 3.2, 1.4, 0.55)
      g.dot(x + 6, r.y + 7.9, 2.6, INK).dot(x + 6, r.y + 7.9, 1.8, c.state === 'asleep' ? '#b8b3c6' : c.state === 'waiting' ? AMBER : '#3ddc5a')
      drawText(ctx, text, x + 10.4, r.y + 7.9, (theme.plate ?? PLATE)[2], { size, weight: 700 })
    }
  }

  /** A white panel with a thick dark border; `bar` is the height of its coloured title. */
  card(x, y, w, h, r, bar = 0, color = '#2f8cf0') {
    const { top: g } = this
    g.box(x - 1.1, y + 0.8, w + 2.2, h + 1.8, r + 1.1, 'rgba(40, 24, 50, 0.35)').box(x - 1.1, y - 1.1, w + 2.2, h + 2.2, r + 1.1, INK).box(x, y, w, h, r, '#fffdf4')
    if (bar) g.box(x, y, w, bar, [r, r, 0, 0], shade(color, -0.1)).box(x, y, w, bar * 0.55, [r, r, 0, 0], shade(color, 0.3)).box(x, y + bar, w, 0.8, 0, INK)
  }

  drawBubble(b) {
    const a = this.actors.get(b.id)
    if (!a) return
    const { top: g, layout: L } = this
    const { size } = b
    const step = size * 1.28
    const x0 = a.drawX ?? a.x
    const grow = this.still() ? 1 : Math.min(1, (this.t - b.from) * 6, (b.until - this.t) * 6)
    if (grow <= 0) return
    const beside = a.boss && a.place?.roam
    let { lines } = b
    const room = Math.max(x0 - 17, L.W - x0 - 18)
    if (beside) lines = wrap(a.data.now, Math.min(82, room - 10), 3, size)
    const w = Math.max(...lines.map((l) => measure(l, size))) + 9
    const h = lines.length * step + 4.6
    const below = a.place?.talk === 'below'
    const left = beside && x0 - 17 >= Math.min(w, room)
    const x = beside ? (left ? x0 - 13 - w : x0 + 13) : clamp(x0 - w / 2, 3, L.W - w - 3)
    const y = beside ? a.y - 29 : below ? a.y + 25 : Math.max(2, a.y - 36.5 - (this.theme.tall ?? 0) - h)
    g.ctx.save()
    // It grows out of the one who speaks
    const [ox, oy] = beside ? [left ? x + w : x, y + 7] : [x0, below ? y : y + h]
    g.ctx.translate(ox, oy)
    g.ctx.scale(0.7 + 0.3 * grow, 0.7 + 0.3 * grow)
    g.ctx.translate(-ox, -oy)
    g.alpha(grow, () => {
      this.card(x, y, w, h, 4)
      for (const [e, color] of [[1.1, INK], [0, '#fffdf4']]) {
        if (beside) { const d = left ? 1 : -1; g.shape((c) => { c.moveTo(ox - d * 0.8, oy - 2.6 - e); c.lineTo(ox + d * (3.8 + e * 1.6), oy + 0.6); c.lineTo(ox - d * 0.8, oy + 2.6 + e) }, color) }
        else { const d = below ? -1 : 1; g.shape((c) => { c.moveTo(ox - 3 - e, oy - d * 0.8); c.lineTo(ox + 0.8, oy + d * (3.8 + e * 1.6)); c.lineTo(ox + 3 + e, oy - d * 0.8) }, color) }
      }
      lines.forEach((line, i) => drawText(g.ctx, line, x + 4.5, y + 2.3 + step * (i + 0.5), INK, { size }))
    })
    g.ctx.restore()
  }

  /** A soft frame around whoever is pointed at or chosen. */
  drawMarks() {
    const { ctx } = this.top
    for (const id of new Set([this.hovered, this.selected])) {
      const box = id && this.boxOf(id)
      if (!box) continue
      for (const [width, color] of [[3.6, INK], [1.9, id === this.selected ? '#ffd23c' : '#ffffff']]) {
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        ctx.roundRect(box.x - 1, box.y - 1, box.w + 2, box.h + 2, 6)
        ctx.stroke()
      }
    }
  }

  drawEmpty() {
    const { top, layout: L } = this
    const size = this.type(6)
    const text = 'No workers right now'
    const w = measure(text, size, 600) + 18
    const r = L.rooms[0]
    const x = r.x + (r.w - w) / 2
    const y = r.y + r.wall + (r.h - r.wall) * 0.7 - 8
    this.card(x, y, w, 16, 5)
    drawText(top.ctx, text, x + w / 2, y + 8, INK, { size, weight: 600, align: 'center' })
  }

  /** Where somebody can be pointed at, in units. */
  boxOf(id) {
    const a = this.actors.get(id)
    if (!a) return null
    if (!a.boss && !a.path.length && a.place?.cw) return { x: a.x - 26, y: a.y - 31, w: 52, h: 54 }
    return { x: (a.drawX ?? a.x) - 10, y: a.y - 31, w: 20, h: 33 }
  }

  /** The desk of somebody who is elsewhere still belongs to them. */
  whoAt(x, y) {
    for (const a of [...this.actors.values()].sort((p, q) => q.y - p.y)) {
      const b = this.boxOf(a.id)
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return a.id
    }
    for (const [cid, area] of this.layout?.areas ?? [])
      for (const [i, d] of area.desks.entries())
        if (Math.abs(x - d.x) < 25 && y > d.y - 12 && y < d.y + 24) return this.slots.get(cid)?.[i] ?? ''
    const M = this.layout?.machine
    if (M && this.state?.machine?.holder && x > M.x - 42 && x < M.x + 76 && y > M.y && y < M.y + 84) return this.actors.has(this.state.machine.holder.owner) ? this.state.machine.holder.owner : ''
    for (const c of this.crates ?? []) if (c.actor && Math.abs(x - c.spot.x) < 10 && Math.abs(y - c.spot.y + 6) < 11) return c.actor.id
    return ''
  }

  /** Somebody's picture for the panel: head and shoulders. */
  portrait(id, el) {
    const a = this.actors.get(id)
    if (!a) return false
    const g = pen(el.getContext('2d'))
    const s = el.width / 27
    g.ctx.setTransform(1, 0, 0, 1, 0, 0)
    g.ctx.clearRect(0, 0, el.width, el.height)
    g.ctx.setTransform(s, 0, 0, s, el.width / 2, el.height + 6 * s)
    drawPerson(g, a.look, this.theme.outfit(a.look, a.boss), { ...REST, smile: 0.7 })
    return true
  }
}

/** The usual window: round at the top. */
const arched = (c, x, y, w, h, grow) => c.roundRect(x, y, w, h, [9 + grow, 9 + grow, 0.8 + grow / 2, 0.8 + grow / 2])

const reading = (base, t) => ({ ...base, lx: -7.6, ly: -10, rx: 7.6, ry: -10, item: 'sheet', lookX: Math.sin(t * 1.3) * 1.1, lookY: 0.9, tilt: Math.sin(t * 0.8) * 0.05, smile: 0.4 })
/** Hand at the chin; then the head is scratched; then something is written down. */
function thinking(base, t) {
  const c = t % 9
  if (c < 4) return { ...base, lx: 0.6, ly: -9.4, rx: 3.4, ry: -14, lookX: 1 + Math.sin(t * 0.7) * 0.6, lookY: -1.1, tilt: 0.1 + Math.sin(t * 0.8) * 0.05, smile: 0.1, brow: 0.5 }
  if (c < 6.2) return { ...base, lx: -5.2, ly: -7.4, rx: 6.6 + Math.sin(t * 15) * 0.9, ry: -25.6, lookX: -1.2, lookY: -0.6, tilt: -0.12, smile: -0.1, brow: 0.2 }
  return { ...base, lx: -4.4, ly: -9.6, rx: 1.4 + Math.sin(t * 12) * 1, ry: -10.6, lookY: 1, tilt: 0.05, smile: 0.8, brow: 0.7, item: 'pad' }
}
/** Sips, looks at the clock, drums on the desk. */
function waiting(base, t) {
  const c = t % 9.5
  if (c < 4) return sipping(base, c, 4)
  if (c < 6.6) return { ...base, lx: -2.2, ly: -13, rx: 1.4, ry: -12, lookX: -0.8, lookY: 1, tilt: -0.07, smile: 0, item: 'watch' }
  return { ...base, lx: -5.4, ly: -7.6, rx: 6.4, ry: -8.8 - Math.max(0, Math.sin(t * 14)) * 1.2, lookX: 1.6 * Math.sin(t * 0.9), lookY: -0.4, smile: 0.1 }
}
/** In line: from one leg to the other, a look at the watch, a sip, a word with the next one, a yawn. */
function queueing(base, t) {
  const c = t % 4.6
  const calm = { ...base, turn: 0.6, rx: 5.4, ry: -9.6, lx: -3.4, ly: -6.6, item: 'ticket', smile: 0.2, lean: Math.sin(t * 1.5) * 0.045 }
  switch (Math.floor(t / 4.6) % 6) {
    case 1: return { ...calm, turn: 0.2, lx: -1.8, ly: -13, rx: 5.4, ry: -7.4, lookX: -0.8, lookY: 1, item: 'watch', smile: -0.1, squash: Math.sin(t * 8) > 0.6 ? 0.03 : 0 }
    case 2: return { ...sipping(base, c + 0.2, 4.6), turn: 0.4 }
    case 3: return { ...calm, turn: -0.75, rx: 6, ry: -7, lx: -7 + Math.sin(t * 4) * 1.6, ly: -12 + Math.cos(t * 4) * 1.2, item: '', mouth: Math.max(0, Math.sin(t * 11)) * 0.9, smile: 0.9, brow: 0.6 }
    case 5: { const y = Math.sin(clamp(c / 3, 0, 1) * Math.PI); return { ...calm, turn: 0.1, lx: -5.6 - y * 3, ly: -7 - y * 17, rx: 5.6 + y * 3, ry: -7 - y * 17, eyes: y > 0.4 ? 0 : 1, mouth: y * 1.1, squash: -y * 0.08, item: '' } }
    default: return calm
  }
}
/** A sip from the mug once in `every` seconds. */
function sipping(base, t, every) {
  const c = t % every
  const up = clamp(Math.min(c / 0.5, (2 - c) / 0.5), 0, 1)
  return { ...base, lx: -5.4, ly: -7.4, rx: 6.2 - up * 3.6, ry: -9.6 - up * 6, item: 'mug', eyes: up > 0.6 ? 0 : base.eyes, tilt: base.tilt - up * 0.07 }
}

const AMBER = '#f3b23a'
const MUTED = '#6d687f'
/** The moving parts and moods of the machines, all at rest. */
const freshRig = () => ({
  door: 0, bellows: 0, lever: 0, needle: 0.45, flare: 0, swirl: 0, // the furnace, and what several share
  out: 0.5, scan: 0, fright: 0, jam: 0, // the copier
  pizza: 0, toss: 0, pan: 0, soup: '#ffb02e', // the oven and stove
  breath: 0, chomp: 0, giggle: 0, sneeze: 0, shine: 0, bow: 0, brew: 0.5, hue: '#5af0a0', // the dragon
})
const PLATE = ['#f0b063', '#c47d34', '#4a2410']
const LAMPS = { waiting: '#ffc021', queueing: '#ffc021', stuck: '#ff3b26', finished: '#4db8ff' }

const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor(s / 60) % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`
}

/** The sky at an hour: two colours, how much night there is, how far the sun has gone. */
export function sky(h) {
  const stops = [
    [0, '#1f2650', '#4a4f8c', 1], [5, '#2c3266', '#6a5f9c', 1], [6.5, '#7f86c8', '#ffc3a0', 0.6], [8, '#8fcdf2', '#e3f5f6', 0],
    [16.5, '#86c5ef', '#e8f5ee', 0], [18, '#8a80c6', '#ffb58c', 0.45], [19.5, '#3d3f80', '#a873a4', 0.85], [21, '#1f2650', '#4a4f8c', 1], [24, '#1f2650', '#4a4f8c', 1],
  ]
  const next = stops.findIndex((s) => s[0] > h)
  const i = next < 0 ? stops.length - 1 : next
  const [a, b] = [stops[i - 1], stops[i]]
  const f = clamp((h - a[0]) / (b[0] - a[0]), 0, 1)
  return { top: blend(a[1], b[1], f), low: blend(a[2], b[2], f), night: a[3] + (b[3] - a[3]) * f, sun: clamp((h - 6) / 13, 0, 1) }
}

/* ── The work at the machine ── */

const between = (a, b) => a + Math.random() * (b - a)
const wave = (f) => Math.sin(clamp(f, 0, 1) * Math.PI)
const smooth = (f) => { const x = clamp(f, 0, 1); return x * x * (3 - 2 * x) }

/**
 * Whoever keeps the furnace going: one task after another, chosen by what the furnace needs
 * (`rig.needle`: how well it is fed) and never the same as the last ones. A task is a row of
 * small steps; each step knows its place, its pose and what it does to the machine.
 */
class Shift {
  constructor(theme) {
    const { spots } = theme
    this.theme = theme
    this.spots = spots
    this.x = spots.watch[0]
    this.y = spots.watch[1]
    this.steps = []
    this.before = []
    this.held = ''
    this.load = 0
    this.dir = 1
    this.walked = 0
    this.at = 0
    this.step = null
  }

  /** `minutes`: how long the job runs already. A long one is worked calmly, with more pauses. */
  choose(rig, minutes) {
    const feed = () => {
      const n = 1 + (Math.random() * 2.6 | 0)
      const s = [['go', 'pile', 'shovel'], ['scoop', 1.5], ['go', 'hatch'], ['open', 0.7], ['throw', 1.2]]
      for (let i = 1; i < n; i++) s.push(['go', 'pile'], ['scoop', between(1.2, 1.7)], ['go', 'hatch'], ['throw', between(1, 1.3)])
      return [...s, ['close', 0.6]]
    }
    const all = {
      feed,
      crate: () => [['go', 'pile', ''], ['lift', 1], ['go', 'hatch'], ['open', 0.8], ['push', 1.3], ['close', 0.6], ['dust', 1.1]],
      pump: () => [['go', 'bellows', ''], ['pump', between(3, 6)]],
      vent: () => [['go', 'lever', ''], ['pull', 2.4]],
      gauge: () => [['go', 'gauge', ''], ['look', between(1.8, 2.8)], [rig.needle > 0.5 ? 'nod' : 'frown', 1.1]],
      poke: () => [['go', 'hatch', 'poker'], ['open', 0.7], ['poke', between(2.4, 4)], ['close', 0.6]],
      bar: () => [['go', 'hatch', 'tongs'], ['open', 0.7], ['grab', 1.2], ['close', 0.5], ['go', 'bucket'], ['dip', 2.6], ['admire', 1.4]],
      note: () => [['go', 'watch', 'board'], ['note', between(2.6, 5)]],
      wipe: () => [['wipe', 1.9]],
      drink: () => [['go', 'watch', 'mug'], ['drink', between(2.4, 4)]],
      lean: () => [['go', 'watch', 'shovel'], ['lean', between(2.6, 4) + Math.min(5, minutes * 0.3)]],
    }
    const calm = 1 + Math.min(1.5, minutes / 15)
    const odds = {
      feed: rig.needle < 0.45 ? 6 : 2, crate: rig.needle < 0.6 ? 1.8 : 0.8, pump: rig.needle < 0.7 ? 2.4 : 0.4, vent: rig.needle > 0.8 ? 7 : 0.3,
      gauge: 1.5, poke: 1.3, bar: 1.3, note: 0.9 * calm, wipe: 1.3, drink: 0.5 * calm, lean: 0.7 * calm,
    }
    const own = this.theme.tasks?.(rig, minutes, calm)
    if (own) {
      for (const k in all) if (!(k in own)) delete all[k]
      for (const k in own) { odds[k] = own[k][0]; if (own[k][1]) all[k] = own[k][1] }
    }
    const names = Object.keys(all).filter((n) => !this.before.includes(n))
    let pick = Math.random() * names.reduce((s, n) => s + odds[n], 0)
    const name = this.before.length ? names.find((n) => (pick -= odds[n]) <= 0) ?? names[0] : names[0]
    this.before = [name, ...this.before].slice(0, 3)
    this.task = name
    this.pace = between(0.88, 1.2)
    this.steps = all[name]()
  }

  update(dt, rig, minutes, tell) {
    if (!this.step) {
      if (!this.steps.length) this.choose(rig, minutes)
      const [name, arg, held] = this.steps.shift()
      if (held !== undefined) this.held = held
      this.step = { name, arg }
      this.at = 0
      this.beat = -1
    }
    const { name, arg } = this.step
    if (name === 'go') {
      const [tx, ty] = this.spots[arg]
      const dx = tx - this.x
      const dy = ty - this.y
      const d = Math.hypot(dx, dy)
      const go = Math.min(d, (this.held === 'crate' || this.load ? 20 : 26) * this.pace * dt)
      if (d > 0.3) {
        this.x += (dx / d) * go
        this.y += (dy / d) * go
        this.walked += go
        if (Math.abs(dx) > 1) this.dir = Math.sign(dx)
      } else {
        this.dir = this.theme.faces?.[arg] ?? { pile: -1, bucket: -1 }[arg] ?? 1
        this.step = null
      }
      return
    }
    this.at += dt * this.pace
    const f = this.at / arg
    /** Once, when the step passes this point. */
    const once = (n, when, what) => { if (f >= when && this.beat < n) { this.beat = n; what() } }
    const act = this.theme.acts?.[name]
    if (act?.run) act.run({ s: this, rig, f, t: this.at, dt, once, tell })
    else if (name === 'scoop') once(0, 0.5, () => { this.load = 1; tell('scoop') })
    if (name === 'lift') once(0, 0.5, () => { this.held = 'crate' })
    if (name === 'open') { rig.door = smooth(f * 1.2); once(0, 0, () => tell('hatch')) }
    if (name === 'close') { rig.door = 1 - smooth(f * 1.2); once(0, 0.7, () => tell('hatch')) }
    if (name === 'throw') once(0, 0.5, () => { this.load = 0; rig.flare = 1; rig.needle = Math.min(1, rig.needle + 0.17); tell('coal') })
    if (name === 'push') once(0, 0.55, () => { this.held = ''; rig.flare = 1.2; rig.needle = Math.min(1, rig.needle + 0.28); tell('crate') })
    if (name === 'pump') {
      rig.bellows = this.squeeze()
      const n = Math.floor(this.at / 0.9)
      if (n > this.beat && (this.at / 0.9) % 1 > 0.35) { this.beat = n; rig.flare = Math.max(rig.flare, 0.75); rig.needle = Math.min(1, rig.needle + 0.05); tell('pump') }
    }
    if (name === 'pull') {
      rig.lever = wave(f * 1.05) ** 0.5
      once(0, 0.3, () => tell('vent'))
      if (f > 0.25 && f < 0.85) rig.needle = Math.max(0.35, rig.needle - dt * 0.35)
    }
    if (name === 'poke') { const n = Math.floor(this.at / 0.75); if (n > this.beat) { this.beat = n; rig.flare = Math.max(rig.flare, 0.6); tell('poke') } }
    if (name === 'grab') once(0, 0.6, () => { this.held = 'bar' })
    if (name === 'dip') once(0, 0.3, () => { this.held = 'cooled'; tell('hiss') })
    if (name === 'wipe') once(0, 0.35, () => tell('sweat'))
    if (name === 'nod') once(0, 0.2, () => tell('good'))
    if (this.at >= arg) {
      if (name === 'admire') this.held = 'tongs'
      if (name === 'pump') rig.bellows = 0
      this.step = null
    }
  }

  squeeze = () => { const c = (this.at / 0.9) % 1; return c < 0.45 ? smooth(c / 0.45) : 1 - smooth((c - 0.45) / 0.55) }

  pose(base) {
    const { step, dir } = this
    const f = step ? clamp(this.at / (Number(step.arg) || 1), 0, 1) : 0
    const t = this.at
    const turn = dir * 0.95
    const p = { ...base, turn, smile: 0.4 }
    const x = (v) => v * dir
    const near = (fx, fy, bx, by) => (dir > 0 ? { rx: x(fx), ry: fy, lx: x(bx), ly: by } : { lx: x(fx), ly: fy, rx: x(bx), ry: by })
    const tool = near(7, -8.4, 0.6, -10.4)
    if (!step || step.name === 'go') {
      const stride = this.walked * 0.46
      const swing = Math.sin(stride)
      const carry = this.held === 'crate' || this.theme.carry?.includes(this.held) ? near(7, -9.4, 6.4, -10) : this.held && this.held !== 'mug' && this.held !== 'board' ? near(6.6, -9.6 + Math.abs(swing) * 0.5, 0, -10.4) : near(-swing * 4 + 1, -6.8, swing * 4 + 1, -6.8)
      return { ...p, ...carry, stride, walking: true, bob: -Math.abs(Math.cos(stride)) * 0.8, squash: Math.cos(stride * 2) * 0.05, lean: x(this.held === 'crate' || this.load ? -0.09 : 0.06) }
    }
    const act = this.theme.acts?.[step.name]
    if (act?.pose) return { ...p, ...act.pose({ f, t, x, near, dir, squeeze: this.squeeze }) }
    switch (step.name) {
      case 'scoop': { const d = wave(f * 1.1); return { ...p, ...near(7, -8 + d * 3, 0.6, -10.6 + d * 1), lean: x(d * 0.26), squash: d * 0.12, lookY: 0.9 } }
      case 'lift': { const d = wave(f); return { ...p, ...near(7, -8 + d * 5, 6, -8.6 + d * 5), lean: x(d * 0.28), squash: d * 0.16, brow: -0.6 } }
      case 'open': case 'close': { const k = step.name === 'open' ? smooth(f) : 1 - smooth(f); return { ...p, ...near(9 + k * 3, -14 - k * 1.4, 1, -8.6), lean: x(0.1 + k * 0.06), lookY: -0.2 } }
      case 'throw': {
        // Back, then all the weight forward
        const back = f < 0.4 ? smooth(f / 0.4) : 0
        const out = f >= 0.4 ? smooth((f - 0.4) / 0.16) * (1 - smooth((f - 0.68) / 0.32)) : 0
        return { ...p, ...near(7 - back * 4 + out * 6, -8.4 - back * 1.4 - out * 4.6, 0.6 - back * 4 + out * 6, -10.4 - out * 2.4), lean: x(-back * 0.16 + out * 0.27), squash: back * 0.08 - out * 0.08, mouth: out * 0.9, brow: -0.6 }
      }
      case 'push': { const o = smooth(f / 0.5) * (1 - smooth((f - 0.7) / 0.3)); return { ...p, ...near(7.4 + o * 5.6, -10 - o * 3, 6.4 + o * 5, -10.6 - o * 3), lean: x(o * 0.3), brow: -0.8, mouth: o * 0.7 } }
      case 'pump': { const s = this.squeeze(); return { ...p, ...near(6.4, -13.6 + s * 6.4, 4.6, -14 + s * 6.4), lean: x(0.08 + s * 0.24), squash: s * 0.15 - 0.03, eyes: s > 0.7 ? 0 : 1, brow: -0.6, mouth: s * 0.6 } }
      case 'pull': { const d = wave(f * 1.05) ** 0.5; return { ...p, ...near(8 + d * 1, -20 + d * 11, 2, -8.4), lean: x(-d * 0.16), squash: d * 0.08, lookY: -0.8 + d * 0.6, mouth: d * 0.6 } }
      case 'look': return { ...p, ...near(6 + Math.sin(t * 6) * 0.7 * (Math.sin(t * 1.7) > 0 ? 1 : 0), -14, 0.4, -9), lean: x(0.13), lookX: x(1), lookY: -0.9, brow: 0.9, smile: 0, tilt: x(-0.08) }
      case 'nod': return { ...p, turn: x(0.3), rx: 8, ry: -16.6, lx: -5.4, ly: -7, smile: 1, eyes: 0, squash: Math.sin(t * 12) * 0.05, item2: 'thumb' }
      case 'frown': return { ...p, turn: x(0.3), rx: 6.6, ry: -23, lx: -5.4, ly: -7, smile: -0.6, brow: -0.4, tilt: Math.sin(t * 9) * 0.05 }
      case 'poke': { const s = Math.max(0, Math.sin(t * 8.4)); return { ...p, ...near(6 + s * 5, -11, 0 + s * 5, -12.2), lean: x(0.08 + s * 0.13), brow: -0.4 } }
      case 'grab': { const o = wave(f); return { ...p, ...near(6 + o * 5, -11.4, 0.6 + o * 4.6, -12), lean: x(o * 0.2), brow: -0.7, tilt: x(-0.05) } }
      case 'dip': { const d = smooth(f / 0.25) * (1 - smooth((f - 0.75) / 0.25)); return { ...p, ...near(6.6, -9.6 + d * 2.4, 0.4, -11 + d * 1.4), lean: x(d * 0.2), eyes: d > 0.6 && t % 0.8 < 0.5 ? 0 : 1, lookY: 0.8, tilt: x(-d * 0.12) } }
      case 'admire': return { ...p, turn: x(0.5), ...near(6.4, -16, 1, -12), smile: 1, lookX: x(1), lookY: -0.6, brow: 0.7 }
      case 'note': return { ...p, turn: 0.25, lx: -4.6, ly: -10.4, rx: 1 + Math.sin(t * 11) * 0.9 * (t % 2.2 < 1.4 ? 1 : 0), ry: -11.8, lookX: t % 2.2 < 1.4 ? -0.4 : 1.4, lookY: t % 2.2 < 1.4 ? 1 : -0.5, smile: 0.2 }
      case 'wipe': { const d = wave(f) ** 0.6; return { ...p, turn: x(0.3), rx: 6 - d * (6 + Math.sin(t * 6) * 3.4), ry: -7 - d * 14.6, lx: -5.4, ly: -7, eyes: d > 0.5 ? 0 : 1, smile: -0.1, mouth: d * 0.5, squash: d * 0.05, tilt: -0.05 } }
      case 'dust': return { ...p, turn: x(0.2), lx: -2 - Math.abs(Math.sin(t * 13)) * 2.6, ly: -11, rx: 2 + Math.abs(Math.sin(t * 13)) * 2.6, ry: -11, smile: 0.9 }
      case 'drink': return { ...sipping(p, t + 0.4, 2.4), turn: x(0.3) }
      case 'lean': return { ...p, turn: 0.7, rx: 6.4, ry: -13.4, lx: 5, ly: -12.6, lean: 0.07, lookX: 0.8, lookY: Math.sin(t) * 0.4, eyes: t % 3.4 < 0.14 ? 0 : 1, tilt: 0.06 + Math.sin(t * 0.8) * 0.03 }
      default: return { ...p, ...tool }
    }
  }
}

/** A small robot that stokes when the job's owner is busy elsewhere. Same poses, other body. */
function drawRobot(g, p) {
  const { ctx } = g
  const dir = p.turn < 0 ? -1 : 1
  ctx.save()
  ctx.rotate(p.lean)
  ctx.scale(1 + p.squash * 0.4, 1 - p.squash * 0.8)
  g.ink = 0.85
  const arm = (hx, hy, s) => g.curve(s * 4.6, -11, s * 6.4 + hx * 0.25, -7.4, hx, hy, 1.9, '#9db2d0').dot(hx, hy, 1.8, '#ffc02e')
  g.box(-5.6, -3.4, 11.2, 3.6, 1.8, '#4a5a80')
  g.plain(() => { for (const x of [-3.4, 0, 3.4]) g.dot(x, -1.6, 0.9, '#c9d6ea') })
  if (dir > 0) arm(p.lx, p.ly, -1)
  else arm(p.rx, p.ry, 1)
  g.box(-6, -14, 12, 11, 3.4, g.across(-6, 6, '#ffffff', '#dbe6f4', '#a9bad4')).plain(() => g.dot(-3 + dir, -6.4, 0.9, '#54e84a').dot(dir, -6.4, 0.9, '#ffc02e').dot(3 + dir, -6.4, 0.9, '#f4483a'))
  ctx.save()
  ctx.translate(0, -14)
  ctx.rotate(p.tilt)
  g.line([0, -10, 0, -13.6], 1, '#9db2d0').dot(0, -14.4, 1.6, '#ff3b26')
  g.box(-7.6, -11, 15.2, 11, 4.4, g.down(-11, 0, '#ffffff', '#c9d6ea')).box(-5.8 + dir * 1.3, -8.8, 11.6, 6.6, 2.8, '#1c3566')
  g.plain(() => {
    for (const s of [-1, 1]) {
      const x = dir * 2 + s * 2.5 + p.lookX * 0.4
      if (p.eyes > 0.25) g.oval(x, -5.6 + p.lookY * 0.5, 1.1, 1.6, '#7df6ff')
      else g.line([x - 1, -5.4, x + 1, -5.4], 0.7, '#7df6ff')
    }
    g.gloss(-5, -10.2, 10, 2, 1, 0.8)
  })
  ctx.restore()
  if (dir > 0) arm(p.rx, p.ry, 1)
  else arm(p.lx, p.ly, -1)
  g.ink = 0
  ctx.restore()
}

/** What the stoker has in the hands. `front` and `rear`: the two hands, forward one first. */
function drawTool(g, held, load, p, dir, step, t, theme) {
  const front = dir > 0 ? [p.rx, p.ry + p.bob] : [p.lx, p.ly + p.bob]
  const rear = dir > 0 ? [p.lx, p.ly + p.bob] : [p.rx, p.ry + p.bob]
  const dx = front[0] - rear[0]
  const dy = front[1] - rear[1]
  const d = Math.max(1, Math.hypot(dx, dy))
  const along = (n) => [front[0] + (dx / d) * n, front[1] + (dy / d) * n]
  g.ink = 0.85
  if (theme.tools?.[held]) theme.tools[held]({ g, p, dir, front, rear, along, d, load, step, t, angle: Math.atan2(dy, dx) })
  else if (held === 'shovel') {
    if (step === 'lean' || step === 'open' || step === 'close') {
      // Stood on its blade
      const x = step === 'lean' ? front[0] : dir * 1.4
      g.line([x, -13.6, x, -3], 1.5, '#e09a4a').box(x - 2.8, -4.6, 5.6, 5.4, [1, 1, 2.6, 2.6], '#a9bdd8').box(x - 2, -15, 4, 1.8, 0.9, '#f4483a')
      if (load && step !== 'lean') g.dot(x, -5.4, 1.9, '#3b3448')
    } else {
      const [ax, ay] = along(-d - 3)
      const [bx, by] = along(5)
      g.line([ax, ay, bx, by], 1.5, '#e09a4a')
      g.ctx.save()
      g.ctx.translate(bx, by)
      g.ctx.rotate(Math.atan2(dy, dx))
      g.box(-0.6, -2.8, 6.8, 5.6, [1, 2.6, 2.6, 1], g.down(-3, 3, '#dfeaf6', '#93a8c6'))
      g.ctx.restore()
      if (load) { const [cx, cy] = along(8); g.dot(cx - 1.6, cy - 1.6, 1.9, '#3b3448').dot(cx + 1.4, cy - 1.8, 2, '#4a4258').dot(cx, cy - 3.6, 1.8, '#3b3448') }
    }
  } else if (held === 'poker') {
    const [ax, ay] = along(-d - 2)
    const [bx, by] = along(12)
    g.line([ax, ay, bx, by], 1.3, '#8ea4c4').line([bx, by, bx + dir * 0.4, by - 2.4], 1.3, '#ff8420')
  } else if (held === 'tongs' || held === 'bar' || held === 'cooled') {
    const [bx, by] = along(8)
    g.line([rear[0], rear[1] - 0.6, bx, by - 1], 1.1, '#8ea4c4').line([rear[0], rear[1] + 0.8, bx, by + 1], 1.1, '#8ea4c4')
    if (held !== 'tongs') {
      if (held === 'bar') g.plain(() => g.dot(bx + dir * 2, by, 6, g.round(bx + dir * 2, by, 6, 'rgba(255, 200, 70, 0.8)', 'rgba(255, 150, 40, 0)')))
      g.box(bx - 2 + dir * 2, by - 2.2, 7, 4.4, 1, held === 'bar' ? (t % 0.4 < 0.2 ? '#ffb02e' : '#ffc64a') : '#a9bdd8').gloss(bx - 1.2 + dir * 2, by - 1.6, 5, 1.2, 0.5, 0.9)
    }
  } else if (held === 'crate') {
    const x = dir * 7 - 6
    g.box(x, front[1] - 8, 12, 10, 1.2, '#d9893a').line([x + 1.6, front[1] + 0.4, x + 10.4, front[1] - 6.4], 1.3, '#a9652b').box(x, front[1] - 8, 12, 2.2, 0.8, '#f0b063')
  } else if (held === 'board') {
    g.box(p.lx - 2.4, p.ly + p.bob - 5.6, 8, 9.4, 1, '#b9783f').box(p.lx - 1.4, p.ly + p.bob - 4.2, 6, 7.2, 0.4, '#ffffff').box(p.lx + 0.2, p.ly + p.bob - 6.4, 2.8, 1.8, 0.7, '#a9bdd8')
    g.plain(() => { for (let i = 0; i < 3; i++) g.box(p.lx - 0.6, p.ly + p.bob - 2.8 + i * 1.8, 4.2 - i * 0.8, 0.7, 0.3, '#2f8cf0') })
    g.line([p.rx, p.ry + p.bob, p.rx - 1.4, p.ry + p.bob + 3], 1, '#ffc02e')
  }
  g.ink = 0
}
