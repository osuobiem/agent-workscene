// The little people: one body, many looks. A look comes from the worker's id, the clothes from the
// theme. Drawn as smooth shapes from a pose of plain numbers, so any two poses can blend.
import { clear, shade } from './pixel.js'

const SKIN = ['#ffdcc4', '#f7c9a3', '#e3a87c', '#c5895d', '#9a6545', '#74492f']
const HAIR = ['#33283d', '#5d3a2a', '#95592f', '#cf9440', '#eccb74', '#c4553b', '#8f93a5', '#e9e4ee']
export const ACCENTS = [
  '#f4483a', '#2f8cf0', '#ffc021', '#2fb457', '#9a55ea', '#ff8420',
  '#14b3b0', '#ff62a8', '#4b5cf0', '#93cf27', '#b8713a', '#8fa3c4',
]
const STYLES = ['short', 'long', 'bun', 'wavy', 'curly', 'bob', 'short', 'tail', 'bald']
const EXTRAS = ['', 'glasses', 'beard', '', 'freckles', 'moustache', '', 'glasses', 'earring', 'beard']

export function lookOf(number, accent) {
  const skin = SKIN[number % 6]
  let hair = HAIR[(number >>> 4) % HAIR.length]
  // Dark hair on dark skin gets lost at this size.
  if (number % 6 >= 4 && hair === HAIR[1]) hair = HAIR[0]
  return {
    skin,
    hair,
    style: STYLES[(number >>> 8) % STYLES.length],
    extra: EXTRAS[(number >>> 13) % EXTRAS.length],
    hat: (number >>> 17) % 6,
    accent,
  }
}

/** Standing still. Hands are measured from the feet; `turn` is -1 (left) to 1 (right). */
export const REST = {
  turn: 0, back: 0, lx: -5.6, ly: -6.4, rx: 5.6, ry: -6.4, stride: 0, sit: 0, bob: 0, tilt: 0,
  lookX: 0, lookY: 0, eyes: 1, smile: 0.6, mouth: 0, mask: 0, hop: 0, lean: 0, squash: 0, brow: 0, kick: 0,
}

/** Moves every number of a pose a part of the way to another. */
export function ease(now, to, part) {
  for (const k in REST) now[k] += ((to[k] ?? REST[k]) - now[k]) * part
  return now
}

// The head is drawn as before around HEAD_Y and then made larger from the neck up.
const HEAD_Y = -20.3
const HEAD_R = 6.2
const BIG = 1.24
const NECK = -13.6

/** An arm as one bow. The nearer the hand, the more the elbow sticks out: down and away, or sideways for a raised hand. */
function limb(g, x0, y0, x1, y1, length, s, width, color) {
  const d = Math.hypot(x1 - x0, y1 - y0)
  const out = Math.sqrt(Math.max(0, length * length - d * d)) * 0.8
  const raised = y1 < y0 - 3
  g.curve(x0, y0, (x0 + x1) / 2 + s * out * (raised ? 1 : 0.55), (y0 + y1) / 2 + out * (raised ? 0.15 : 0.7), x1, y1, width, color)
}

function hairBehind(g, l, turn) {
  const c = shade(l.hair, -0.12)
  const y = HEAD_Y
  if (l.style === 'long') g.box(-6.9 - turn, y - 4, 13.8, 14.5, [6, 6, 5, 5], c)
  if (l.style === 'bob') g.box(-7.1 - turn, y - 4, 14.2, 10.2, [6, 6, 4.5, 4.5], c)
  if (l.style === 'wavy') g.dot(-5.6 - turn, y + 3, 2.9, c).dot(5.6 - turn, y + 3, 2.9, c).box(-6.8 - turn, y - 3, 13.6, 7, 4, c)
  if (l.style === 'curly') for (let i = 0; i < 9; i++) g.dot(Math.cos((i / 8) * Math.PI) * 6 - turn, y + 1.5 - Math.sin((i / 8) * Math.PI) * 5.6, 2.7, c)
  if (l.style === 'tail') {
    const side = turn > 0.3 ? -1 : 1
    g.oval(side * 7.2, y + 2.6, 2.3, 4.8, c, side * -0.35).dot(side * 6.1, y - 1.6, 1.2, l.accent)
  }
}

function hairFront(g, l, turn, covered) {
  const c = l.hair
  const y = HEAD_Y
  if (l.style === 'bald') return
  if (covered) {
    // Under a hat only the sides show
    for (const s of [-1, 1]) if (s * turn < 0.5) g.oval(s * 5.7 - turn * 1.4, y - 0.2, 1.3, l.style === 'long' || l.style === 'bob' ? 4 : 2.2, c)
    return
  }
  g.inside((p) => p.arc(0, y - 0.3, HEAD_R + 0.7, 0, Math.PI * 2), () => {
    g.box(-8, y - 8, 16, 5.4, 0, c)
    g.oval(-3.4 + turn * 2, y - 3.1, 5, 2.4, c, -0.25).oval(4.2 + turn * 2, y - 3.4, 3.8, 2.2, c, 0.3)
    for (const s of [-1, 1]) if (s * turn < 0.5) g.oval(s * 6.4 - turn * 2, y - 0.8, 1.7, 3, c)
    g.alpha(0.25, () => g.oval(-2 + turn, y - 5.2, 3.4, 0.9, '#ffffff', -0.2))
  })
  if (l.style === 'bun') g.dot(-turn * 2, y - 7.6, 2.9, c).alpha(0.25, () => g.oval(-1 - turn * 2, y - 8.6, 1.2, 0.6, '#ffffff', -0.3))
  if (l.style === 'curly') for (const [x, dy, r] of [[-4.6, -4.4, 2.5], [-1.8, -6.2, 2.7], [1.8, -6.2, 2.7], [4.6, -4.4, 2.5]]) g.dot(x, y + dy, r, c)
}

function face(g, l, p) {
  const y = HEAD_Y
  const fx = p.turn * 2.5 + p.lookX * 0.7
  const fy = y + 1.4 + p.lookY * 0.5
  const gap = 2.35 * (1 - Math.abs(p.turn) * 0.18)
  const ink = '#33293f'
  g.alpha(0.5, () => { for (const s of [-1, 1]) if (s * p.turn < 0.5) g.oval(fx + s * 4, fy + 2.3, 1.2, 0.8, '#ff6a5c') })
  if (l.extra === 'beard') {
    g.inside((c) => c.arc(0, y, HEAD_R + 0.5, 0, Math.PI * 2), () => g.shape((c) => {
      c.moveTo(fx - 5.2, fy + 1.4)
      c.bezierCurveTo(fx - 5, fy + 6.6, fx + 5, fy + 6.6, fx + 5.2, fy + 1.4)
      c.bezierCurveTo(fx + 3, fy + 2.6, fx - 3, fy + 2.6, fx - 5.2, fy + 1.4)
    }, l.hair))
  }
  // Big white eyes: the pupils look about, the brows say how it goes
  for (const s of [-1, 1]) {
    const x = fx + s * gap * 1.05
    const far = 1 - Math.max(0, s * p.turn) * 0.16
    if (p.eyes > 0.25) {
      const h = 2.35 * Math.min(1.12, p.eyes)
      g.inked(0.5, () => g.oval(x, fy - 0.5, 1.75 * far, h, '#ffffff'))
      const px = x + Math.max(-0.75, Math.min(0.75, p.turn * 0.55 + p.lookX * 0.45))
      const py = fy - 0.4 + Math.max(-0.95, Math.min(0.95, p.lookY * 0.75))
      g.plain(() => g.oval(px, py, 0.98, 1.3 * Math.min(1, h / 2), ink).dot(px - 0.35, py - 0.5, 0.42, '#ffffff'))
    } else g.plain(() => g.curve(x - 1.5, fy - 0.2, x, fy + (p.smile > 0.8 ? -2 : 1.3), x + 1.5, fy - 0.2, 0.75, ink))
    const up = -3.9 - p.brow * 0.9
    g.plain(() => g.line([x - s * 1.5, fy + up + (p.smile < -0.2 ? -0.9 : 0.1) * 1, x + s * 1.3, fy + up + (p.smile < -0.2 ? 0.7 : 0.35)].map((v, n) => v + (n % 2 && p.brow < -0.3 ? (n === 1 ? 1.4 : 0) : 0)), 0.85, shade(l.hair, -0.45)))
  }
  const my = fy + 3.1
  g.ink *= 0.6
  if (p.mouth > 0.15) g.oval(fx, my + 0.1, 0.95, 1.1 * p.mouth, '#8c3b3f')
  else if (p.smile > 0.8) {
    g.shape((c) => {
      c.moveTo(fx - 1.6, my - 0.5)
      c.quadraticCurveTo(fx, my + 2.7, fx + 1.6, my - 0.5)
      c.closePath()
    }, '#8c3b3f')
  } else g.curve(fx - 1.1, my, fx, my + p.smile * 1.3, fx + 1.1, my, 0.6, shade(l.skin, -0.55))
  g.ink /= 0.6
  if (l.extra === 'moustache') g.curve(fx - 2.3, my - 0.4, fx - 1.1, my - 1.7, fx, my - 0.8, 1.1, l.hair).curve(fx + 2.3, my - 0.4, fx + 1.1, my - 1.7, fx, my - 0.8, 1.1, l.hair)
  if (l.extra === 'glasses') {
    g.plain(() => g.ring(fx - gap * 1.08, fy - 0.4, 2.35, 0.6, '#33203c').ring(fx + gap * 1.08, fy - 0.4, 2.35, 0.6, '#33203c').line([fx - 0.4, fy - 0.6, fx + 0.4, fy - 0.6], 0.75, '#33203c'))
  }
  if (l.extra === 'freckles') for (const [a, b] of [[-3.6, 1.2], [-2.6, 1.7], [2.6, 1.7], [3.6, 1.2]]) g.dot(fx + a, fy + b, 0.28, shade(l.skin, -0.35))
}

/**
 * Draws somebody with the feet at 0, 0.
 * wear: { top, sleeve, legs, shoes, covers, body(g, p), hat(g, p), mask(g, p) } from the theme's outfit().
 */
export function drawPerson(g, look, wear, p) {
  const { ctx } = g
  const side = Math.abs(p.turn)
  const dir = p.turn < 0 ? -1 : 1
  ctx.save()
  ctx.translate(0, -p.hop)
  // The whole body gives: flat when it lands, long when it springs; and leans into the work
  ctx.rotate(p.lean)
  ctx.scale(1 + p.squash * 0.5, 1 - p.squash)
  const ink = g.ink
  g.ink = 0.85

  // Legs: a pair of pendulums, one half a turn after the other
  const swing = Math.sin(p.stride)
  const amount = p.sit > 0.5 ? 0 : wear.walking ? 1 : 0
  for (const s of [-1, 1]) {
    const far = s * dir < 0
    const a = swing * s * amount
    const lift = Math.max(0, Math.cos(p.stride) * -s) * amount * 1.9
    const hip = s * (2.2 - side * 1.2)
    // One leg can kick out to the side it faces
    const out = s * dir > 0 ? p.kick : 0
    const foot = out ? hip + out * 7 : p.sit > 0.5 ? s * 2.7 : hip + (side > 0.4 ? a * 3.6 * dir : 0)
    const y = out ? -Math.abs(out) * 4.6 : side > 0.4 ? -lift : -Math.max(0, a) * 1.8
    const c = far && side > 0.4 ? shade(wear.legs, -0.18) : wear.legs
    g.line([hip, -6.2, foot, -1.9 + y], 3.5, c)
    g.box(foot - 2 + (side > 0.4 ? dir * 0.8 : 0), -1.9 + y, 4.3, 2.3, [1.3, 1.3, 0.8, 0.8], far && side > 0.4 ? shade(wear.shoes, -0.2) : wear.shoes)
  }

  ctx.translate(0, p.bob)
  const shoulder = 4.1 - side * 3.5
  const arm = (hx, hy, s, dark) => {
    const x0 = s * shoulder
    limb(g, x0, -12.4, hx, hy, 8.2, s, 2.9, dark ? shade(wear.sleeve, -0.2) : shade(wear.sleeve, -0.07))
    g.dot(hx, hy, 1.6, dark ? shade(look.skin, -0.12) : look.skin)
  }
  const behind = p.back > 0.5
  // The arm on the far side goes behind the body
  if (side > 0.4 || behind) {
    if (dir > 0 || behind) arm(p.lx, p.ly, -1, true)
    if (dir < 0 || behind) arm(p.rx, p.ry, 1, true)
  }
  if (!behind) hairBehind(g, look, p.turn)

  const w = 9.8 - side * 1.6
  g.box(-w / 2, -14.8, w, 10.4, [4.4, 4.4, 3, 3], g.across(-w / 2, w / 2, shade(wear.top, 0.22), wear.top, shade(wear.top, -0.18)))
  wear.body?.(g, p, w, behind)

  // Head
  ctx.save()
  ctx.translate(0, NECK)
  ctx.rotate(p.tilt)
  ctx.scale(BIG, BIG)
  ctx.translate(0, -NECK)
  g.ink *= 0.85
  g.alpha(0.18, () => g.oval(p.turn * 0.6, -13.7, 2.9, 1.1, '#2a1c3a'))
  for (const s of [-1, 1]) if (s * dir < 0 || side < 0.5) g.dot(s * 6 - p.turn * 1.6, HEAD_Y + 1, 1.5, shade(look.skin, -0.07))
  g.oval(0, HEAD_Y, HEAD_R, HEAD_R - 0.15, g.round(-1.6, HEAD_Y - 1.6, 12.4, shade(look.skin, 0.22), look.skin, shade(look.skin, -0.13)))
  if (behind) {
    if (look.style !== 'bald') {
      g.oval(0, HEAD_Y - 0.6, HEAD_R + 0.5, HEAD_R + 0.2, look.hair)
      if (look.style === 'long' || look.style === 'bob') g.box(-6.8, HEAD_Y - 3, 13.6, look.style === 'long' ? 13 : 9, [5, 5, 5, 5], look.hair)
      if (look.style === 'tail') g.oval(0, HEAD_Y + 5, 2.2, 5, shade(look.hair, -0.15)).dot(0, HEAD_Y, 1.3, look.accent)
      if (look.style === 'bun') g.dot(0, HEAD_Y - 7.4, 2.9, look.hair)
    }
  } else {
    face(g, look, p)
    hairFront(g, look, p.turn, wear.covers)
  }
  wear.hat?.(g, p, behind)
  if (p.mask > 0.02 && !behind) wear.mask?.(g, p)
  g.ink /= 0.85
  ctx.restore()

  if (!behind) {
    if (side <= 0.4 || dir < 0) arm(p.lx, p.ly, -1, false)
    if (side <= 0.4 || dir > 0) arm(p.rx, p.ry, 1, false)
  }
  ctx.restore()
  g.ink = ink
}

/** The soft spot under somebody's feet. */
export const footShadow = (g, x, y, size = 1) => g.oval(x, y, 6.4 * size, 1.9 * size, clear('#33264a', 0.2))
