// Wires the event stream, the scene and the page together.
import { startDemo } from './demo.js'
import { drawText } from './font.js'
import { areasOf, makeLayout } from './layout.js'
import { Scene } from './scene.js'
import * as sound from './sound.js'
import { THEMES, themeById } from './themes.js'
import { issueText, Panel, renderList, tipContent } from './ui.js'

const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(location.search)
// The server answers only on this computer: anywhere else this is the public page, which has only the demo
const home = ['localhost', '127.0.0.1'].includes(location.hostname)
const demo = !home || params.get('demo') === '1'
const calm = matchMedia('(prefers-reduced-motion: reduce)')

const saved = {
  get(key) {
    try {
      return localStorage.getItem(`agent-workscene.${key}`)
    } catch {
      return null
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`agent-workscene.${key}`, value)
    } catch {
      /* private window: not remembered */
    }
  },
}

let state = null
let selected = ''
let listOpen = false
let scale = 1 // CSS pixels for one unit of the picture
const MAX_UNIT = 7
const MAX_PIXELS = 10_000_000 // for one canvas: a very large screen is drawn a little coarser
const buttons = new Map()

const hour = params.has('hour') && Number.isFinite(Number(params.get('hour'))) ? Number(params.get('hour')) % 24 : null
const scene = new Scene($('scene'), {
  still: () => calm.matches,
  hour,
  onMoved: (what) => (what === 'size' ? sizeCanvas() : placeButtons()),
  onEvent: (name) => sound.play(name),
  onMachine: (on) => sound.setMachine(on),
})
const panel = new Panel($('panel'), { onClose: () => select(''), onOpen: (id) => select(id), portrait: (id, c) => scene.portrait(id, c) })

const find = (id) => {
  for (const c of state?.controls ?? []) {
    if (c.owner === id) return { data: c, control: c, boss: true }
    const w = c.workers.find((x) => x.id === id)
    if (w) return { data: w, control: c, boss: false }
  }
  return null
}

/* ── Size: as big as fits ── */

function fitScene() {
  if (listOpen) return
  const box = $('stage')
  if (!box.clientWidth || !box.clientHeight) return
  const areas = areasOf(state?.controls ?? [{ id: '', workers: [] }], (c) => c.workers.filter((x) => x.state !== 'finished' && x.state !== 'gone').length)
  // The most units for a width that still fills the height: people as large as they fit.
  let W = box.clientWidth < 660 ? 178 : 0
  for (let w0 = 400; !W; w0 += 4) {
    const unit = box.clientWidth / w0
    if (unit > MAX_UNIT) continue
    if (unit < 1.8) break
    const fits = (width) => {
      const h = (box.clientHeight * width) / box.clientWidth
      const l = makeLayout(width, h, areas)
      return l.H <= h + 0.01 && l
    }
    const l = fits(w0)
    if (!l) continue
    W = w0
    // A little smaller is worth it for a second line of desks
    for (let w1 = w0; l.deskLines < 2 && w1 <= w0 * 1.14; w1 += 4) if (fits(w1).deskLines > 1) { W = w1; break }
  }
  // Nothing fits: rather a scroll bar than tiny people
  W ||= Math.max(400, Math.round(box.clientWidth / 2.5))
  const unit = box.clientWidth / W
  const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (box.clientWidth * box.clientHeight)))
  scale = unit
  scene.resize(W, box.clientHeight / unit, unit, ratio)
  sizeCanvas()
}

function sizeCanvas() {
  const { W, H } = scene.layout ?? {}
  if (!W) return
  const c = $('scene')
  c.style.width = `${W * scale}px`
  c.style.height = `${H * scale}px`
  $('frame').style.width = c.style.width
  placeButtons()
}

/* ── One real button over each person ── */

function syncButtons() {
  const wanted = new Set()
  for (const c of state.controls) {
    for (const [id, d, boss] of [...(c.owner ? [[c.owner, c, true]] : []), ...c.workers.map((w) => [w.id, w, false])]) {
      if (!scene.actors.has(id)) continue
      wanted.add(id)
      let b = buttons.get(id)
      if (!b) {
        b = document.createElement('button')
        b.type = 'button'
        b.addEventListener('focus', () => point(id))
        b.addEventListener('blur', () => point(''))
        b.addEventListener('click', () => select(id))
        buttons.set(id, b)
      }
      const label = boss ? `${d.boss}, mission control ${d.name}. ${d.now}` : `${d.name}, ${issueText(d) || 'no issue'}, ${d.title}. ${d.now}`
      if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label)
      if (!b.isConnected) $('people').append(b)
    }
  }
  for (const [id, b] of buttons)
    if (!wanted.has(id)) {
      b.remove()
      buttons.delete(id)
    }
  placeButtons()
}

function placeButtons() {
  for (const [id, b] of buttons) {
    const box = scene.boxOf(id)
    if (!box) continue
    const next = `${Math.round(box.x * scale)}px,${Math.round(box.y * scale)}px,${box.w * scale},${box.h * scale}`
    if (b.dataset.at === next) continue
    b.dataset.at = next
    b.style.transform = `translate(${Math.round(box.x * scale)}px, ${Math.round(box.y * scale)}px)`
    b.style.width = `${box.w * scale}px`
    b.style.height = `${box.h * scale}px`
  }
  if (scene.hovered) placeTip()
}

/* ── Pointing and choosing ── */

function point(id) {
  scene.hovered = id
  const found = id && id !== selected && find(id)
  $('tip').hidden = !found
  if (found) {
    $('tip').replaceChildren(...tipContent(found.data, found.boss, scene.theme.words))
    placeTip()
  }
  $('stage').style.cursor = id ? 'pointer' : ''
  if (calm.matches) scene.wake()
}

function placeTip() {
  const tip = $('tip')
  const box = scene.boxOf(scene.hovered)
  if (tip.hidden || !box) return
  const f = $('frame').getBoundingClientRect()
  const m = tip.parentElement.getBoundingClientRect()
  const x = f.left - m.left + (box.x + box.w / 2) * scale - tip.offsetWidth / 2
  const above = f.top - m.top + box.y * scale - tip.offsetHeight - 8
  const y = above > 4 ? above : f.top - m.top + (box.y + box.h) * scale + 8
  tip.style.left = `${Math.max(6, Math.min(m.width - tip.offsetWidth - 6, x))}px`
  tip.style.top = `${Math.min(y, m.height - tip.offsetHeight - 6)}px`
}

function select(id) {
  const before = selected
  selected = id
  scene.selected = id
  if (!id) {
    panel.hide()
    const back = listOpen ? document.querySelector(`[data-w="${CSS.escape(before)}"]`) : buttons.get(before)
    back?.focus({ preventScroll: true })
    point(listOpen ? '' : back ? before : '')
  } else {
    point('')
    // The panel opens on the side away from the one it is about.
    const box = scene.boxOf(id)
    $('panel').classList.toggle('left', !listOpen && Boolean(box) && box.x > scene.layout.W * 0.55)
    showPanel()
    $('panel').focus({ preventScroll: true })
  }
  scene.wake()
}

function showPanel() {
  const found = selected && find(selected)
  if (!found) {
    if (selected) select('')
    return
  }
  panel.show(selected, found.data, found.boss, found.control, { ...scene.theme.words, id: scene.theme.id })
}

$('stage').addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return
  const r = $('scene').getBoundingClientRect()
  const id = scene.whoAt((e.clientX - r.left) / scale, (e.clientY - r.top) / scale)
  if (id !== scene.hovered) point(id)
})
$('stage').addEventListener('pointerleave', () => point(''))
$('stage').addEventListener('click', (e) => {
  if (e.target.closest('button')) return
  const r = $('scene').getBoundingClientRect()
  select(scene.whoAt((e.clientX - r.left) / scale, (e.clientY - r.top) / scale))
})

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape' && selected) {
    e.preventDefault()
    return select('')
  }
  if (e.target.matches?.('textarea, select, input:not([type=range]), [contenteditable]')) return
  const key = e.key.toLowerCase()
  if (key === 'f') return e.repeat || toggleFull()
  if (key === 'l') return setView(!listOpen)
  if (key === 's') return $('sound').click()
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  const dir = arrows[e.key]
  if (!dir || listOpen || $('panel').contains(document.activeElement)) return
  e.preventDefault()
  const here = [...buttons].find(([, b]) => b === document.activeElement)?.[0]
  const from = here && scene.boxOf(here)
  if (!from) return [...buttons.values()][0]?.focus()
  let best = null
  let bestScore = Infinity
  for (const [id, b] of buttons) {
    const box = scene.boxOf(id)
    if (id === here || !box) continue
    const dx = box.x + box.w / 2 - from.x - from.w / 2
    const dy = box.y + box.h / 2 - from.y - from.h / 2
    const ahead = dx * dir[0] + dy * dir[1]
    if (ahead < 4) continue
    const score = ahead + Math.abs(dx * dir[1] + dy * dir[0]) * 2.5
    if (score < bestScore) {
      bestScore = score
      best = b
    }
  }
  best?.focus()
})

/* ── Theme, list, sound ── */

function setTheme(id, remember = true) {
  const theme = themeById(id)
  document.documentElement.dataset.theme = theme.id
  sound.setTheme(theme.id)
  scene.setTheme(theme.id)
  for (const b of $('themes').children) b.setAttribute('aria-pressed', String(b.dataset.id === theme.id))
  if (remember) saved.set('theme', theme.id)
  if (selected) showPanel()
  panel.redraw()
}

function setView(list, remember = true) {
  listOpen = list
  $('list').hidden = !list
  $('stage').hidden = list
  $('view').setAttribute('aria-pressed', String(list))
  if (remember) saved.set('view', list ? 'list' : 'scene')
  point('')
  scene.pause(list)
  if (list) {
    if (state) renderList($('list'), state, select)
  } else fitScene()
}

for (const t of THEMES) {
  const b = document.createElement('button')
  b.type = 'button'
  b.dataset.id = t.id
  b.textContent = t.name
  b.addEventListener('click', () => setTheme(t.id))
  $('themes').append(b)
}
$('view').addEventListener('click', () => setView(!listOpen))

/* ── Sound: starts only with a click or a key, as browsers ask ── */

const SOUND = { off: ['Sound', 'Turn the sound on (S)'], waiting: ['Sound paused', 'Starts with your next click or key'], on: ['Sound', 'Turn the sound off (S)'] }
sound.init({
  on: saved.get('sound') === 'on',
  vol: saved.get('volume') === null ? NaN : Number(saved.get('volume')),
  told: (s) => {
    $('sound').lastElementChild.textContent = SOUND[s][0]
    $('sound').title = SOUND[s][1]
    $('sound').dataset.state = s
    $('sound').setAttribute('aria-pressed', String(s === 'on'))
    $('volume').hidden = s !== 'on'
  },
})
$('volume').value = String(Math.round(sound.getVolume() * 100))
$('volume').addEventListener('input', () => {
  sound.setVolume($('volume').value / 100)
  saved.set('volume', String($('volume').value / 100))
})
$('sound').addEventListener('click', () => {
  if (sound.state() === 'on') sound.stop()
  else sound.start()
  saved.set('sound', sound.state() === 'off' ? 'off' : 'on')
})
for (const kind of ['click', 'keyup'])
  document.addEventListener(kind, (e) => {
    if (sound.state() === 'waiting' && !e.target.closest?.('#sound')) sound.start()
  }, true)
document.addEventListener('visibilitychange', () => sound.setHidden(document.hidden))
$('themes').hidden = THEMES.length < 2

/* ── Fullscreen ── */

const root = document.documentElement
const IDLE_MS = 3000
let idleTimer = 0
let lastPlace = ''

function note(text) {
  $('note').textContent = text
  clearTimeout(note.timer)
  note.timer = setTimeout(() => ($('note').textContent = ''), 4000)
}

async function toggleFull() {
  if (!document.fullscreenEnabled) return note('Fullscreen is not available here')
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await root.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    note('The browser did not allow fullscreen')
  }
}

/** Shows the bar and the pointer, and counts down again. */
function awake() {
  root.classList.remove('idle')
  clearTimeout(idleTimer)
  if (document.fullscreenElement) idleTimer = setTimeout(rest, IDLE_MS)
}
function rest() {
  // Never hide a control that somebody has reached with the keyboard
  if (document.querySelector('header :focus-visible')) return awake()
  root.classList.add('idle')
  point('')
}

document.addEventListener('fullscreenchange', () => {
  const on = Boolean(document.fullscreenElement)
  root.classList.toggle('full', on)
  $('full').setAttribute('aria-pressed', String(on))
  $('full').title = on ? 'Leave fullscreen (F)' : 'Fullscreen (F)'
  awake()
})
document.addEventListener('pointermove', (e) => {
  // Browsers also report a move when only the page moved under a resting mouse
  const place = `${e.screenX},${e.screenY}`
  if (place !== lastPlace) awake()
  lastPlace = place
})
for (const kind of ['pointerdown', 'keydown', 'focusin', 'wheel']) document.addEventListener(kind, awake, { passive: true })
$('full').hidden = !document.fullscreenEnabled
$('full').title = 'Fullscreen (F)'
$('full').addEventListener('click', toggleFull)

/* ── Data ── */

let fresh = true

function receive(next) {
  state = next
  document.body.classList.add('ready')
  // What happened while nobody was connected is shown, but makes no sound
  scene.setState(next, { quiet: fresh })
  fresh = false
  fitScene()
  syncButtons()
  if (listOpen) renderList($('list'), next, select)
  if (selected) showPanel()
  if (scene.hovered) point(scene.hovered)
  const { working, waiting } = next.counts
  document.title = working + waiting ? `${working} working · Agent Workscene` : 'Agent Workscene'
}

function status(kind, text) {
  $('link').className = kind
  if ($('link').lastElementChild.textContent !== text) $('link').lastElementChild.textContent = text
}

const NOTICE = {
  folder: 'No Claude Code sessions found on this computer',
  nobody: 'Nobody has worked here lately',
  format: 'Claude Code writes its files in a new way that this version cannot read',
}

let source = null
function connect() {
  fresh = true
  source?.close()
  source = new EventSource('/events')
  source.addEventListener('state', (e) => {
    status('on', 'Live')
    try {
      const next = JSON.parse(e.data)
      if (next.notice) status('off', NOTICE[next.notice])
      receive(next)
    } catch (error) {
      console.error(error)
    }
  })
  source.onerror = () => {
    status('off', 'Reconnecting')
    fresh = true
    // The browser tries again by itself, unless it was turned away for good.
    if (source.readyState === EventSource.CLOSED) setTimeout(connect, 3000)
  }
}

setTheme(params.get('theme') ?? saved.get('theme') ?? 'factory', false)
setView((params.get('view') ?? saved.get('view') ?? (calm.matches ? 'list' : 'scene')) === 'list', false)
if (demo) {
  $('demo').hidden = false
  $('link').hidden = true
  $('get').hidden = home
  startDemo(receive, params)
} else {
  connect()
  // A hidden tab asks for nothing, and the server then reads nothing.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      source?.close()
      source = null
    } else if (!source) connect()
  })
}

new ResizeObserver(fitScene).observe($('stage'))
calm.addEventListener('change', () => scene.wake())
setInterval(() => {
  if (document.hidden || !state) return
  if (selected) showPanel()
  if (calm.matches) scene.wake()
}, 1000)
setInterval(() => {
  if (listOpen && !document.hidden && state) renderList($('list'), state, select)
}, 15_000)

// For checks in a browser.
window.workscene = { scene, select }
