// A theme is only furniture, clothes, tools and words; the simulation and the people are shared.
// Sizes every theme keeps to, in units: bench 46x21, machine 76x70, sofa 58x22, delivery 46x46,
// door 22x36, trophy 11x11, things 46x34. Everything is drawn with the pen from pixel.js.
import { blend, clear, INK, lineOf, seeded, shade } from './pixel.js'

const FIRE = ['#fff4c2', '#ffd45e', '#ff9d42', '#ef6a3c']

/** One tongue of fire: a drop that leans. */
function tongue(g, x, y, w, h, lean, color) {
  g.shape((c) => {
    c.moveTo(x + lean, y - h)
    c.bezierCurveTo(x + w * 0.2 + lean * 0.4, y - h * 0.62, x + w * 0.62, y - h * 0.42, x + w * 0.5, y - w * 0.28)
    c.bezierCurveTo(x + w * 0.42, y + w * 0.12, x - w * 0.42, y + w * 0.12, x - w * 0.5, y - w * 0.28)
    c.bezierCurveTo(x - w * 0.62, y - h * 0.42, x - w * 0.2 + lean * 0.4, y - h * 0.62, x + lean, y - h)
  }, color)
}

export function fire(g, x, y, w, h, t) {
  const ink = g.ink
  g.ink = 0
  const n = 3
  for (const [size, color, speed] of [[1, FIRE[3], 5], [0.74, FIRE[2], 6.3], [0.48, FIRE[1], 7.6], [0.26, FIRE[0], 9]])
    for (let i = 0; i < n; i++) {
      const c = x + ((i + 0.5) / n - 0.5) * w * 0.72
      const tall = h * (i === 1 ? 1 : 0.72) * size * (0.86 + 0.14 * Math.sin(t * speed + i * 2.1))
      tongue(g, c, y, (w / n) * 1.5 * (0.5 + size * 0.5), tall, Math.sin(t * speed * 0.6 + i * 1.7) * 1.5 * size, color)
    }
  g.ink = ink
}

const SHADE = '#33264a'
const between = (a, b) => a + Math.random() * (b - a)

/** A leaf from a stem's foot, leaning by an angle. */
function leaf(g, x, y, angle, long, wide, color) {
  const { ctx } = g
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  g.shape((c) => {
    c.moveTo(0, 0)
    c.bezierCurveTo(-wide, -long * 0.35, -wide * 0.8, -long * 0.8, 0, -long)
    c.bezierCurveTo(wide * 0.8, -long * 0.8, wide, -long * 0.35, 0, 0)
  }, color)
  g.alpha(0.25, () => g.line([0, -1, 0, -long * 0.8], 0.4, '#ffffff'))
  ctx.restore()
}

/** A five-pointed star. */
function star(g, x, y, r, color) {
  return g.shape((c) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const d = i % 2 ? r * 0.48 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) } }, color)
}

/* ───────────────────────── Factory ───────────────────────── */

const WOOD = '#e8a04c'
const WOOD_DARK = '#a9652b'
const COPPER = '#f08a3e'
const TEAL = '#2fa8a4'
const TEAL_DARK = '#1b7480'
const CREAM = '#fff4d8'
const STEEL = '#b9cbe0'
const STEEL_DARK = '#7389a8'
const CORAL = '#f5563f'
const AMBER = '#ffc02e'
const NAVY = '#33457a'

/** Where the hats sit: the head is a ball round 0, HEAD. */
const HATS = ['hard', 'hard', 'beanie', 'hard', 'cap', 'muffs']

function dome(g, color, top = -28.8, wide = 7.1) {
  g.shape((c) => {
    c.moveTo(-wide, -21.4)
    c.bezierCurveTo(-wide - 0.2, top - 1.3, wide + 0.2, top - 1.3, wide, -21.4)
    c.closePath()
  }, g.round(-2.5, -26.5, 11, shade(color, 0.28), color, shade(color, -0.12)))
}

function hat(g, kind, color, p, behind) {
  const x = behind ? 0 : p.turn
  if (kind === 'hard') {
    dome(g, color)
    g.box(-1.6 + x * 1.4, -28.9, 3.2, 7, 1.6, shade(color, 0.3))
    g.box(-8 + x * 1.5, -22.6, 16, 2.1, 1.05, shade(color, -0.08))
    g.alpha(0.5, () => g.oval(-3.9, -26, 1.5, 0.7, '#ffffff', -0.7))
  } else if (kind === 'beanie') {
    dome(g, color, -29.6)
    g.dot(0, -29.6, 2, shade(color, 0.35))
    g.box(-7.4, -23.9, 14.8, 3.5, 1.75, shade(color, 0.2))
    g.alpha(0.3, () => { for (let i = -5; i <= 5; i += 2.5) g.line([i, -23.1, i, -21.2], 0.5, shade(color, -0.3)) })
  } else if (kind === 'cap') {
    dome(g, color, -28)
    if (!behind) g.oval(x * 5.2, -21.4, 6.3, 1.7, shade(color, -0.16))
    g.dot(0, -27.5, 0.8, shade(color, -0.16))
  } else {
    // Ear defenders over the hair
    g.ctx.strokeStyle = shade(color, -0.1)
    g.ctx.lineWidth = 1.5
    g.ctx.beginPath()
    g.ctx.ellipse(0, -20.4, 7.3, 7.6, 0, Math.PI * 1.02, Math.PI * 1.98)
    g.ctx.stroke()
    // From the side there is one, over the near ear
    if (Math.abs(x) > 0.5) g.box(-x * 1.8 - 2.2, -22, 4.4, 5.6, 2.2, color).box(-x * 1.8 - 1, -20.8, 2, 3.2, 1, shade(color, 0.25))
    else for (const s of [-1, 1]) g.box(s * 7 - 1.7, -21.4, 3.4, 5, 1.7, color)
  }
}

const factory = {
  id: 'factory',
  name: 'Factory',
  night: '#7d72a8',
  lamp: '#ffd9a0',
  paint: {
    mat: 'rgba(98, 196, 236, 0.5)', dash: '#fff3c0', column: ['#ffe08a', '#f7a928'], board: ['#b8742f', '#9a5a22'], shelf: ['#f0b063', '#c47d34'],
    rug: '#e8432e', sheet: ['#ffffff', '#d9dcf0'], arch: '#3a4d80', rung: '#ffd873',
  },
  poses: {
    writing: (t) => ({ mask: 1, lx: -5.6, ly: -9.8, rx: 6.4 + Math.sin(t * 1.4), ry: -11.6, tilt: 0.05 + Math.sin(t * 1.4) * 0.04, lookY: 0.8 }),
    testing: (t) => {
      // Takes a cog, holds it to the gauge, and approves
      const c = t % 3.6
      if (c < 0.8) return { turn: 0.3, lx: -5, ly: -8.4, rx: 8.6, ry: -8.4, lookX: 1.2, lookY: 0.9 }
      if (c < 2.5) return { turn: -0.35, lx: -8.6, ly: -11.4, rx: -4.6 + Math.sin(t * 9) * 0.4, ry: -10.6, lookX: -1.4, lookY: 0.2, brow: 0.6, smile: 0.1 }
      return { turn: 0, lx: -5.4, ly: -8.6, rx: 7.6, ry: -17 - Math.sin((c - 2.5) * 3) * 1.4, smile: 1, eyes: 0, squash: Math.sin((c - 2.5) * 11) * 0.03 }
    },
  },
  machineName: 'The furnace',
  shelfName: 'Crates shipped',
  words: {
    arriving: 'Clocking in', reading: 'Studying blueprints', thinking: 'Working it out', writing: 'Welding', testing: 'At the quality gate',
    queueing: 'In line for the furnace', machine: 'Firing the furnace', delivering: 'Loading the van', waiting: 'On a short break',
    stuck: 'Stuck', finished: 'Shift done', gone: 'Left the floor', asleep: 'Dozing',
  },

  outfit(l, boss) {
    const denim = '#4a6290'
    if (boss)
      return {
        top: '#fdfaf4', sleeve: '#fdfaf4', legs: '#4a4a66', shoes: '#33304a', covers: true,
        body: (g, p, w, behind) => {
          // A waistcoat and a tie
          g.box(-w / 2, -13.4, w, 9, [2, 2, 3, 3], '#4a4a66')
          if (behind) return
          const x = p.turn * 1.5
          g.shape((c) => { c.moveTo(x - 2.7, -14.8); c.lineTo(x + 2.7, -14.8); c.lineTo(x, -7.6); c.closePath() }, '#fdfaf4')
          g.shape((c) => { c.moveTo(x - 0.8, -14); c.lineTo(x + 0.8, -14); c.lineTo(x + 1.3, -9.4); c.lineTo(x, -8); c.lineTo(x - 1.3, -9.4); c.closePath() }, l.accent)
        },
        hat: (g, p, behind) => { hat(g, 'hard', '#ffffff', p, behind); if (!behind) g.dot(p.turn * 3, -25, 1.3, AMBER) },
      }
    const kind = HATS[l.hat]
    return {
      top: l.accent, sleeve: l.accent, legs: denim, shoes: '#4a3a44', covers: kind !== 'muffs',
      body: (g, p, w, behind) => {
        // Dungarees
        const x = p.turn * 1.3
        g.box(-w / 2, -8.2, w, 3.8, [0.6, 0.6, 3, 3], denim)
        for (const s of [-1, 1]) g.line([x + s * 2.7, -14.2, x + s * (behind ? 1.2 : 2.5), -9.5], 1.2, denim)
        if (behind) return
        g.box(x - 3.3, -11.6, 6.6, 5.4, [1.3, 1.3, 0, 0], denim).box(x - 1.6, -10.2, 3.2, 2.2, 0.7, shade(denim, 0.18))
        g.dot(x - 2.6, -11, 0.55, AMBER).dot(x + 2.6, -11, 0.55, AMBER)
      },
      hat: (g, p, behind) => hat(g, kind, l.accent, p, behind),
      mask: (g, p) => {
        const y = (p.mask - 1) * 7
        g.alpha(Math.min(1, p.mask * 1.6), () => {
          g.box(-6.5 + p.turn * 1.4, -24.4 + y, 13, 11.6, [4.5, 4.5, 6, 6], g.down(-24, -13, '#7d8da1', '#59677b'))
          g.box(-4.6 + p.turn * 1.4, -21.6 + y, 9.2, 4.6, 1.6, '#22304a')
          g.alpha(0.75, () => g.line([-2.8, -18.2 + y, -1.4, -20.4 + y], 0.9, '#9fe9ff'))
        })
      },
    }
  },

  wall(g, x, y, w, h) {
    // Riveted panels with a bevel, painted blue
    g.box(x, y, w, h, 0, g.fade(y, y + h, '#5cb6dc', '#8fd8ea'))
    for (let i = 0; i < w; i += 32) {
      const b = Math.min(w, i + 32)
      g.box(x + i, y + 13, 1, h - 28, 0, '#3f8db8').box(x + i + 1, y + 13, 0.9, h - 28, 0, '#b4ecf6')
      if (b - i > 30) for (const [a, d] of [[4, 17], [28.6, 17], [4, h - 19], [28.6, h - 19]]) g.dot(x + i + a, y + d + 0.4, 1.1, '#3f8db8').dot(x + i + a, y + d, 0.95, '#d3f5fa')
    }
    g.box(x, y, w, 4.4, 0, '#3a6f9c').box(x, y + 0.6, w, 1, 0, '#6fb0d6').box(x, y + 4.4, w, 1, 0, '#24507a')
    // A copper pipe with a shine
    g.alpha(0.3, () => g.box(x, y + 11.6, w, 2.4, 1, '#1d4668'))
    g.box(x, y + 6.4, w, 5, 0, '#7a3a1c').box(x, y + 7, w, 3.8, 0, COPPER).box(x, y + 7.5, w, 1.1, 0, '#ffd09a').box(x, y + 9.7, w, 1.1, 0, '#c25f22')
    g.inked(0.8, () => { for (let i = 20; i < w - 4; i += 58) g.box(x + i, y + 5.4, 5, 7, 1.4, '#ff9f55').gloss(x + i + 0.8, y + 6, 3.4, 2, 0.8) })
    // Bricks below
    const top = y + h - 16
    g.box(x, top, w, 16, 0, '#8f3d2a')
    const rnd = seeded(Math.round(x * 5 + y + 3))
    for (let r = 0; r < 4; r++)
      for (let i = r % 2 ? -6 : 0; i < w; i += 12) {
        const a = Math.max(0, i + 0.4)
        const b = Math.min(w, i + 11.6)
        if (b <= a) continue
        const c = ['#dd6a48', '#e67a52', '#cf5c3e', '#ee8a60'][(rnd() * 4) | 0]
        g.box(x + a, top + 2 + r * 3.4, b - a, 2.9, 0.5, c).box(x + a + 0.3, top + 2.1 + r * 3.4, Math.max(0, b - a - 0.8), 0.7, 0.3, '#ffb48c')
      }
    g.box(x, top - 1.6, w, 3.2, 0, '#8a5a1e').box(x, top - 1.1, w, 2.2, 0, AMBER).box(x, top - 0.9, w, 0.7, 0, '#fff0b0')
    g.box(x, y + h - 1, w, 1, 0, '#4a2233')
  },

  floor(g, x, y, w, h) {
    // Tiles laid cornerwise, seen from a little above
    g.box(x, y, w, h, 0, '#e9b571')
    const tw = 34
    const th = 16
    g.inside((c) => c.rect(x, y, w, h), () => {
      for (let j = -1; j * th * 0.5 < h + th; j++)
        for (let i = -1; i * tw < w + tw; i++) {
          const cx = i * tw + Math.floor(x / tw) * tw + (j % 2 ? tw / 2 : 0)
          const cy = y + j * th * 0.5
          const tile = (r) => (c) => { c.moveTo(cx, cy - (th / 2) * r); c.lineTo(cx + (tw / 2) * r, cy); c.lineTo(cx, cy + (th / 2) * r); c.lineTo(cx - (tw / 2) * r, cy) }
          g.shape(tile(0.95), j % 2 ? '#f3c583' : '#fad9a0')
          g.line([cx - tw * 0.43, cy - 0.2, cx, cy - th * 0.43], 0.6, j % 2 ? '#ffdfa6' : '#fff0c9')
        }
      g.box(x, y, w, h, 0, g.fade(y, y + h, 'rgba(255, 246, 214, 0.05)', 'rgba(160, 84, 40, 0.16)'))
    })
    // The yellow and black edge
    g.box(x, y + 1.4, w, 3.4, 0, '#33203c').box(x, y + 1.9, w, 2.4, 0, AMBER)
    g.inside((c) => c.rect(x, y + 1.9, w, 2.4), () => { for (let i = -4; i < w; i += 7) g.shape((c) => { c.moveTo(x + i, y + 4.4); c.lineTo(x + i + 3, y + 1.9); c.lineTo(x + i + 6, y + 1.9); c.lineTo(x + i + 3, y + 4.4) }, '#33203c') })
  },

  decor: [
    [26, (g) => {
      // A fan behind glass
      g.lifted(2, 0.8, () => g.dot(13, 14, 11.5, '#f3ead9'))
      g.dot(13, 14, 9.8, '#54707a')
      for (let i = 0; i < 5; i++) { const a = i * 1.257; g.oval(13 + Math.cos(a) * 4.8, 14 + Math.sin(a) * 4.8, 4.6, 2, '#9db9bf', a + 0.5) }
      g.dot(13, 14, 2.2, '#f3ead9')
    }],
    [22, (g) => {
      // A poster
      g.lifted(2, 0.8, () => g.box(1, 3, 20, 25, 1.5, CREAM))
      g.box(2.4, 4.4, 17.2, 16, 1, '#f7c876').dot(11, 13, 4.6, CORAL).shape((c) => { c.moveTo(2.4, 20.4); c.lineTo(8, 12.6); c.lineTo(12, 17); c.lineTo(15, 14.4); c.lineTo(19.6, 20.4) }, TEAL_DARK)
      g.box(5, 22.4, 12, 1.3, 0.6, NAVY).box(7, 24.8, 8, 1, 0.5, '#b8b3bd')
    }],
    [30, (g) => {
      // Tools on a board
      g.lifted(2, 0.8, () => g.box(0, 4, 30, 23, 2.5, WOOD))
      g.box(1.4, 5.4, 27.2, 20.2, 1.6, '#e6b881')
      g.line([6, 12, 6, 22], 1.8, CORAL).box(2.8, 8, 6.4, 4, 1.2, STEEL_DARK)
      g.line([14, 14, 14, 22.4], 2, NAVY).ring(14, 10.6, 2.6, 1.6, STEEL_DARK)
      g.line([21, 9, 21, 15], 1.2, STEEL_DARK).line([21, 16, 21, 22], 2.4, AMBER).line([26, 9, 26, 22], 1.4, STEEL_DARK)
    }],
  ],

  frame: '#fff1cf',
  outside: { hill: '#5fc25a', far: '#8fdc86', roof: '#6d8fd0' },
  room: { back: ['#ffe9a8', '#ffc766'], floor: WOOD, rail: CORAL },

  bench(g) {
    g.alpha(0.3, () => g.oval(23, 20.4, 25, 2.4, SHADE))
    g.box(3, 16.6, 5, 4.6, 1, '#1b5a74').box(38, 16.6, 5, 4.6, 1, '#1b5a74')
    g.box(1, 6, 44, 13.4, [0, 0, 3.4, 3.4], g.down(6, 19.4, '#4cc4d2', TEAL, '#218a96'))
    g.plain(() => g.box(2.2, 8.6, 41.6, 0.9, 0.4, 'rgba(255, 255, 255, 0.5)').box(1.6, 7, 42.8, 1.5, 0, 'rgba(20, 60, 80, 0.45)'))
    for (const x of [4, 42]) g.plain(() => g.dot(x, 16.4, 0.9, '#125a68').dot(x - 0.2, 16.1, 0.7, '#a5eef2'))
    // A thick top, seen from above
    g.box(-1.2, 3.6, 48.4, 4.4, [0, 0, 2.2, 2.2], '#b56a28').box(-1.2, -1.4, 48.4, 7, [3.4, 3.4, 1, 1], g.down(-1, 6, '#ffc877', '#f3ab54'))
    g.grain(0, -0.6, 46, 5.6, '#a55f1f', 3)
    g.gloss(1, -0.7, 44, 1.6, 0.8, 0.75)
  },

  props(g) {
    // A desk lamp and a toolbox
    g.oval(5, 1.6, 3.4, 1.2, NAVY).line([5, 1.4, 3.4, -5, 7.4, -9.4], 1, NAVY)
    g.shape((c) => { c.moveTo(5.4, -10.6); c.quadraticCurveTo(9.6, -13.4, 11.6, -7.4); c.closePath() }, CORAL)
    g.box(35, -4.4, 10, 6.8, 1.5, CORAL).box(35, -4.4, 10, 2.4, [1.5, 1.5, 0, 0], shade(CORAL, 0.2)).box(39, -2.8, 2, 1.8, 0.5, AMBER)
    g.curve(37.6, -4.4, 40, -8.2, 42.4, -4.4, 1, NAVY)
  },
  lampSpot: [9.2, -7], // where the light of the desk lamp starts, from the bench's corner

  things: [
    (g) => {
      // Pipes on a pallet
      g.alpha(0.2, () => g.oval(23, 32.6, 22, 2, SHADE))
      g.box(3, 28.6, 40, 2, 0.8, WOOD).box(5, 30.4, 6, 2.6, 0.6, WOOD_DARK).box(20, 30.4, 6, 2.6, 0.6, WOOD_DARK).box(35, 30.4, 6, 2.6, 0.6, WOOD_DARK)
      for (const [x, y, c] of [[8.6, 23.8, STEEL], [18.2, 23.8, COPPER], [27.8, 23.8, STEEL], [37.4, 23.8, STEEL], [13.4, 15.6, STEEL], [23, 15.6, STEEL], [32.6, 15.6, COPPER], [18.2, 7.4, COPPER], [27.8, 7.4, STEEL]])
        g.dot(x, y, 4.7, g.round(x - 1.5, y - 2, 7, shade(c, 0.4), c, shade(c, -0.2))).dot(x, y, 2.9, shade(c, -0.55))
    },
    (g) => {
      // Two barrels and a crate
      g.alpha(0.2, () => g.oval(23, 32.4, 23, 2, SHADE))
      for (const [x, y, c] of [[2, 8, '#5b9bd0'], [17, 11.4, COPPER]]) {
        g.box(x, y, 14, 32.4 - y, [3, 3, 2.4, 2.4], g.across(x, x + 14, shade(c, 0.25), c, shade(c, -0.22)))
        g.oval(x + 7, y + 1.8, 6.4, 1.7, shade(c, 0.35)).alpha(0.35, () => g.box(x, y + 8, 14, 1, 0, shade(c, -0.5)).box(x, y + 15, 14, 1, 0, shade(c, -0.5)))
      }
      g.box(32, 18, 13, 14.6, 1.5, WOOD).box(33.6, 19.6, 9.8, 11.4, 0.8, '#e9b67e').line([34.4, 30.2, 42.6, 20.4], 1.6, WOOD_DARK)
    },
    (g) => {
      // A fork lift
      g.alpha(0.22, () => g.oval(22, 32.4, 22, 2, SHADE))
      g.box(8, 3, 2, 27, 1, NAVY).box(0, 28.4, 10, 1.6, 0.8, NAVY).box(0, 18, 9, 10, 1.3, WOOD).box(3.4, 18, 2.2, 10, 0, '#f2d3a4')
      g.line([15, 17, 16.6, 4.6, 32, 4.6, 34.6, 17], 1.6, NAVY).box(14.6, 2.6, 20, 3, 1.5, AMBER)
      g.box(11.6, 15, 29, 13.4, [3, 5, 4, 3], g.down(15, 28, '#f9cd6f', AMBER)).box(20, 9.6, 3, 7, 1.4, NAVY).box(20, 14.4, 9, 3, 1.5, NAVY).line([17, 11, 18.6, 16], 1.1, NAVY)
      g.box(36.6, 18, 3.4, 3.6, 1.2, CORAL).box(14, 22, 12, 1.6, 0.8, '#fff1cf')
      for (const x of [18, 34]) g.dot(x, 28.6, 4.4, '#3a3650').dot(x, 28.6, 1.9, '#d6dee6')
    },
    (g) => {
      // Gas bottles on a trolley
      g.alpha(0.2, () => g.oval(23, 32.4, 17, 2, SHADE))
      for (const [x, c] of [[11, '#5b9bd0'], [22, '#3fae78']]) g.box(x, 6, 9.6, 23, [4.8, 4.8, 1.6, 1.6], g.across(x, x + 10, shade(c, 0.28), c, shade(c, -0.2))).box(x + 3.2, 2.4, 3.2, 4.4, 1, STEEL_DARK).box(x, 14, 9.6, 3, 0, CREAM)
      g.line([8, 29.4, 35, 29.4, 35, 5, 39, 3], 1.7, NAVY).dot(12.6, 31, 2.4, '#3a3650').dot(31, 31, 2.4, '#3a3650')
    },
    (g) => {
      // A tall plant in a drum
      g.alpha(0.2, () => g.oval(23, 32.4, 11, 2, SHADE))
      for (const [a, l, c] of [[-1.05, 13, '#4c9a72'], [1.05, 13, '#4c9a72'], [-0.55, 17, '#5fb083'], [0.6, 16.5, '#5fb083'], [0, 19, '#74c397']]) leaf(g, 23, 22, a, l, 3.4, c)
      g.box(16, 20, 14, 12.6, [2, 2, 3, 3], g.across(16, 30, shade(AMBER, 0.25), AMBER, shade(AMBER, -0.15))).box(16, 24, 14, 1.4, 0, shade(AMBER, -0.25))
    },
    (g) => {
      // A drawer chest with a radio on it
      g.alpha(0.2, () => g.oval(23, 32.4, 20, 2, SHADE))
      g.box(5, 12, 36, 20, 2.6, g.down(12, 32, '#f28e78', CORAL))
      for (const y of [14.4, 20.2, 26]) g.box(7.4, y, 31.2, 4.4, 1.2, shade(CORAL, 0.18)).box(19, y + 1.6, 8, 1.2, 0.6, NAVY)
      g.box(10, 3.4, 17, 8.8, 2, '#f3ead9').dot(15, 7.8, 2.7, NAVY).dot(15, 7.8, 1.2, STEEL).box(20, 5.6, 5, 1.6, 0.6, CORAL).dot(21, 9.4, 0.7, NAVY).dot(24, 9.4, 0.7, NAVY).line([24, 3.4, 29, -1.4], 0.7, STEEL_DARK)
    },
  ],

  /** The tools in the hands and on the desk. k: { g, x, y (the feet), t, accent, spark, glow, tool (0..1, how far it has come out) } */
  work(k) {
    const { g, x, y, t, state, tool } = k
    if (state === 'writing') {
      g.box(x - 7, y - 10.6, 14, 2.8, 1, g.down(y - 10.6, y - 7.8, '#d5dee8', STEEL_DARK))
      const tx = x + Math.sin(t * 1.4) * 4
      const on = (Math.sin(t * 1.05) + Math.sin(t * 2.3)) * 0.5 > -0.55
      const [hx, hy] = k.hand
      g.line([hx, hy, tx + 1.6, y - 13], 1.5, NAVY).line([tx + 1.6, y - 13, tx + 0.4, y - 11.4], 0.9, COPPER)
      if (on && tool > 0.8) {
        const f = 0.8 + Math.random() * 0.4
        g.dot(tx, y - 10.8, 4.2 * f, g.round(tx, y - 10.8, 4.4 * f, '#ffffff', 'rgba(150, 230, 255, 0.75)', 'rgba(120, 210, 255, 0)'))
        k.glow(tx, y - 11, 17, '#a8e8ff')
        k.spark(tx, y - 11)
      }
    } else if (state === 'testing') {
      const X = x - 15.5
      const Y = y - 16 + (1 - tool) * 6
      const c = t % 3.6
      const held = c > 0.8 && c < 2.5
      const good = c >= 2.2 && c < 3.4
      g.alpha(tool, () => {
        g.box(X - 1.4, Y + 5, 2.8, 4.4, 0.6, NAVY).dot(X, Y, 7, AMBER).dot(X, Y, 5.4, '#ffffff')
        g.ctx.lineCap = 'butt'
        for (const [a, b, col] of [[0.8, 1.3, '#f4371f'], [1.3, 1.7, '#ffc021'], [1.7, 2.2, '#4fce4a']]) {
          g.ctx.beginPath()
          g.ctx.arc(X, Y, 4.2, Math.PI * a, Math.PI * b)
          g.ctx.strokeStyle = col
          g.ctx.lineWidth = 1.5
          g.ctx.stroke()
        }
        const a = Math.PI * (held ? 0.9 + 1.05 * Math.min(1, (c - 0.8) / 1.1) + Math.sin(t * 14) * 0.03 : good ? 1.95 : 0.9)
        g.line([X, Y, X + Math.cos(a) * 4, Y + Math.sin(a) * 4], 1, INK).dot(X, Y, 1.1, INK)
        g.dot(X, Y - 8.6, 2.2, good ? '#54e84a' : '#2b8a3a')
        if (good) { k.glow(X, Y - 8.6, 12, '#9dffa0'); k.bloom(X, Y - 8.6, 9, '#54e84a') }
      })
      // The cog under test
      const [cx, cy] = held ? [x - 6.6, y - 12.6] : c < 0.8 ? [k.hand[0], k.hand[1] - 1.6] : [x + 11.6, y - 10]
      g.ctx.save()
      g.ctx.translate(cx, cy)
      g.ctx.rotate(held ? t * 2 : 0.3)
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.box(Math.cos(a) * 3 - 1, Math.sin(a) * 3 - 1, 2, 2, 0.4, STEEL_DARK) }
      g.dot(0, 0, 3, STEEL).dot(0, 0, 1.1, NAVY)
      g.ctx.restore()
    } else if (state === 'stuck') {
      // A small engine that only shakes and smokes
      const shake = Math.sin(t * 40) * 0.35 * (Math.sin(t * 3) > 0 ? 1 : 0.2)
      g.box(x + 3.4 + shake, y - 13, 9.6, 6.6, 1.6, '#6fb0d6').box(x + 5 + shake, y - 15.6, 3, 3.2, 0.8, STEEL).line([x + 11 + shake, y - 13, x + 12.4 + shake, y - 16, x + 10.4 + shake, y - 17.6], 1, STEEL_DARK).dot(x + 8.4 + shake, y - 9.6, 1.6, t % 0.5 < 0.25 ? '#ff3b26' : '#7a1c1c')
    }
  },
  /** What is held up to read, with its middle at 0, 0. */
  sheet(g, t) {
    g.box(-8, -4.8, 16, 9.8, 1.2, g.down(-5, 5, '#5b9be6', '#3f7ccb'))
    g.alpha(0.9, () => {
      g.ctx.lineWidth = 0.6
      g.ctx.strokeStyle = '#e2f0ff'
      g.ctx.strokeRect(-6, -2.8, 5, 4)
      g.line([-3.5, 1.2, -3.5, 3], 0.6, '#e2f0ff').ring(3, -0.6, 2, 0.6, '#e2f0ff').line([0.8, 3, 6, 3], 0.6, '#e2f0ff')
    })
    const s = (t * 0.45) % 1
    g.alpha(0.35 * Math.sin(s * Math.PI), () => g.box(-7 + s * 11, -4.8, 2.4, 9.8, 0, '#ffffff'))
  },

  /** Where the hands are needed, from the machine's corner; y from its foot. */
  spots: { pile: [-25, 4], bucket: [-10, 11], bellows: [-15, 3], lever: [-8, 1], gauge: [-3, 5], hatch: [13, 9], watch: [2, 12] },

  machine(g) {
    g.alpha(0.35, () => g.oval(38, 67.8, 40, 3.4, SHADE))
    // The coal bunker, against the wall
    g.box(-42, 47, 19, 18, [2, 2, 1, 1], '#8a5a34').box(-40.6, 48.6, 16.2, 14.4, 1, '#5e3a20')
    for (const [x, y, r] of [[-38, 60, 4], [-31, 59.6, 4.6], [-26.6, 61, 3.4], [-35, 55, 4], [-29.4, 54.4, 3.6], [-33, 50.6, 3]]) g.dot(x, y, r, '#3b3448').plain(() => g.oval(x - r * 0.3, y - r * 0.4, r * 0.4, r * 0.22, '#8f88a8', -0.5))
    g.box(-42.6, 60, 20.4, 6, 1.2, '#b9783f').plain(() => g.box(-41.6, 61, 18.4, 1, 0.5, '#e6ad6c'))
    // Chimney, with a band
    g.box(54, 1, 12, 26, [2, 2, 0, 0], g.across(54, 66, '#e3eefa', STEEL, STEEL_DARK)).box(51.4, -1.4, 17.2, 5, 2, g.across(51, 69, '#ffffff', STEEL, STEEL_DARK)).box(53, 11, 14, 2.8, 0.8, AMBER)
    // Pipe on the right
    g.line([68, 42, 74, 42, 74, 65], 4.4, COPPER).box(70.6, 49, 7, 4, 1.4, AMBER)
    // Boiler
    g.box(8, 61, 11, 7.4, 2, NAVY).box(55, 61, 11, 7.4, 2, NAVY)
    g.shape((c) => {
      c.moveTo(3, 59)
      c.lineTo(3, 33)
      c.bezierCurveTo(3, 5, 69, 5, 69, 33)
      c.lineTo(69, 59)
      c.quadraticCurveTo(69, 65, 63, 65)
      c.lineTo(9, 65)
      c.quadraticCurveTo(3, 65, 3, 59)
    }, g.across(3, 69, '#ff8a68', CORAL, CORAL, '#cf3626'))
    g.plain(() => g.alpha(0.7, () => g.shape((c) => { c.moveTo(9, 28); c.bezierCurveTo(12, 15, 26, 11.6, 38, 12); c.bezierCurveTo(27, 15, 17, 19, 14.6, 28) }, '#ffffff')))
    g.box(1.6, 29.6, 68.8, 5.4, 1.6, g.down(29, 35, '#ffe08a', AMBER))
    g.plain(() => { for (let x = 6; x < 70; x += 7.4) g.dot(x, 32.5, 1.2, '#8a4a10').dot(x - 0.2, 32.2, 0.9, '#fff3c0') })
    g.plain(() => { for (const [x, y] of [[7, 39], [7, 60], [65, 39], [65, 60]]) g.dot(x, y, 1.1, '#8f1f18').dot(x - 0.2, y - 0.2, 0.8, '#ffb09a') })
    // Mouth, with a thick frame
    g.dot(38, 49.6, 15.4, g.across(22, 54, '#dfeaf6', STEEL, STEEL_DARK)).dot(38, 49.6, 11.8, '#33182a')
    g.plain(() => { for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4; g.dot(38 + Math.cos(a) * 13.6, 49.6 + Math.sin(a) * 13.6, 0.85, '#4a5a78') } })
    g.box(23, 62.6, 30, 4, 1.6, NAVY)
  },
  /** rig: { door, bellows, lever, needle, flare }, all 0 to 1. */
  machineFx(k, on, heat, rig) {
    const { g, x, y, t } = k
    const cx = x + 38
    const cy = y + 49.6
    const hot = Math.min(1.25, heat * (0.72 + rig.flare * 0.5))
    // The whole boiler trembles a little when it is well fed
    g.inside((c) => c.arc(cx, cy, 11.4, 0, Math.PI * 2), () => {
      g.dot(cx, cy, 12, g.round(cx, cy + 9, 21, '#ffb13c', '#e8431f', '#4a1626')).alpha(1 - Math.min(1, hot) * 0.85, () => g.dot(cx, cy, 12, '#33182a'))
      for (let i = 0; i < 6; i++) g.oval(cx - 9 + i * 3.6, cy + 10 - (i % 2), 2.8, 2.2, i % 2 ? '#e2452a' : '#6b2436')
      if (hot > 0.05) fire(g, cx, cy + 11.4, 24, 18 * hot, t * (1 + rig.flare * 0.5))
    })
    // The hatch swings out to the right on its hinge
    const shut = 1 - rig.door
    const w = 12.6 * Math.max(0.16, shut)
    g.inked(0.95, () => {
      const hx = cx + 12.6 + (1 - shut) * 2.4
      g.ctx.save()
      g.ctx.translate(hx - w, cy)
      g.ctx.scale(w / 12.6, 1)
      g.dot(0, 0, 12.6, g.across(-12, 12, '#8ea4c4', '#6b81a6', '#4c5f86'))
      if (shut > 0.3) {
        g.dot(0, 0, 7, '#ffd23c')
        g.plain(() => {
          g.inside((c) => c.arc(0, 0, 6.2, 0, Math.PI * 2), () => { g.dot(0, 0, 7, on ? '#ff9a2e' : '#5a2438'); if (hot > 0.05) fire(g, 0, 6.4, 13, 11 * hot, t) })
          for (const a of [-3.2, 0, 3.2]) g.box(a - 0.5, -6.4, 1, 12.8, 0.4, '#33203c')
          g.alpha(0.6, () => g.curve(-4.6, -2, -3.6, -4.8, -0.6, -5.2, 1, '#ffffff'))
        })
      }
      g.ctx.restore()
      if (shut > 0.4) g.box(cx - 13.4 + (1 - shut) * 12, cy - 1.4, 4.4, 2.8, 1.2, AMBER)
    })
    if (rig.door > 0.1 && heat > 0.1) {
      // Light falls out over the floor
      g.alpha(rig.door * 0.5 * Math.min(1, hot), () => g.shape((c) => { c.moveTo(cx - 9, cy + 13); c.lineTo(cx + 9, cy + 13); c.lineTo(cx + 16, cy + 32); c.lineTo(cx - 30, cy + 32) }, g.fade(cy + 13, cy + 32, 'rgba(255, 190, 70, 0.9)', 'rgba(255, 190, 70, 0)')))
      k.shine(cx - 4, cy + 2, 34 + rig.flare * 14, '#ffae3c', rig.door * (0.35 + rig.flare * 0.3) * Math.min(1, hot))
    }
    // Gauge
    const a = Math.PI * (0.8 + 1.4 * Math.max(0, Math.min(1, rig.needle * heat + (on ? Math.sin(t * 9) * 0.012 : 0))))
    g.inked(0.95, () => g.dot(x + 14, y + 44, 6.4, AMBER).dot(x + 14, y + 44, 4.9, '#ffffff'))
    g.ctx.lineCap = 'butt'
    for (const [from, to, c] of [[0.8, 1.55, '#4fce4a'], [1.55, 1.9, '#ffc021'], [1.9, 2.2, '#f4371f']]) {
      g.ctx.beginPath()
      g.ctx.arc(x + 14, y + 44, 3.8, Math.PI * from, Math.PI * to)
      g.ctx.strokeStyle = c
      g.ctx.lineWidth = 1.3
      g.ctx.stroke()
    }
    g.line([x + 14, y + 44, x + 14 + Math.cos(a) * 3.7, y + 44 + Math.sin(a) * 3.7], 1, INK).dot(x + 14, y + 44, 1, INK)
    // Lever with a red knob
    const la = -0.9 + rig.lever * 1.5
    g.inked(0.8, () => g.box(x + 0.4, y + 46, 5, 7, 1.4, NAVY).line([x + 2.4, y + 49, x + 2.4 - Math.cos(la) * 9, y + 49 + Math.sin(la) * 9], 1.8, STEEL).dot(x + 2.4 - Math.cos(la) * 9.6, y + 49 + Math.sin(la) * 9.6, 2.3, '#ff3b26'))
    // Bellows on the floor
    const b = rig.bellows
    g.inked(0.9, () => {
      g.shape((c) => { c.moveTo(x - 9, y + 66 - 9 + b * 6); c.lineTo(x + 4, y + 64); c.lineTo(x - 9, y + 68) }, '#c0642e')
      g.line([x - 13, y + 56 + b * 6.4, x + 3, y + 63], 2.2, WOOD).line([x - 11, y + 68.6, x + 3, y + 65.4], 2.2, WOOD_DARK).box(x + 2, y + 62.4, 6, 3.6, 1.2, STEEL)
    })
    g.plain(() => { for (const i of [0.25, 0.5, 0.75]) g.line([x - 9 + i * 13, y + 57 + b * 6 + i * (7 - b * 6), x - 9 + i * 13, y + 68 - i * 4], 0.7, '#7a3a16') })
    // The bucket
    g.inked(0.9, () => g.shape((c) => { c.moveTo(x - 24.6, y + 71); c.lineTo(x - 14.4, y + 71); c.lineTo(x - 15.6, y + 80); c.lineTo(x - 23.4, y + 80) }, g.across(x - 25, x - 14, '#e3eefa', STEEL, STEEL_DARK)).oval(x - 19.5, y + 71, 5.2, 1.7, '#3fb6ec'))
    // The valve lets off steam when the needle stands high
    g.inked(0.8, () => g.box(x + 28, y + 9.6, 5, 4.6, 1.2, AMBER))
    if (rig.needle > 0.8 && heat > 0.5 && k.every(5)) k.smoke(x + 30.5, y + 7, '#ffffff', 0.7)
    k.glow(cx, cy + 2, 16 + heat * 30 + rig.flare * 16 + rig.door * 14, '#ffb35c')
    k.bloom(cx, cy + 2, 26 * heat + rig.flare * 22 + rig.door * 16, '#ff9a3a')
    if (on && k.every(1.6 + rig.flare * 7)) k.smoke(x + 60, y - 3, rig.flare > 0.6 ? '#d8d0dc' : '#ffffff', 1 + rig.flare * 0.5)
  },

  sofa(g) {
    g.alpha(0.22, () => g.oval(29, 20.6, 30, 2, SHADE))
    g.box(5, 17, 2.4, 4, 1, WOOD_DARK).box(50.6, 17, 2.4, 4, 1, WOOD_DARK)
    g.box(2, -1, 54, 15, [5, 5, 2, 2], g.down(-1, 12, '#74b0ab', TEAL))
    g.box(4, 8, 50, 9.6, 2.6, g.down(8, 17.6, '#83bcb6', '#5f9a96'))
    g.alpha(0.3, () => g.line([20.7, 9, 20.7, 16], 0.6, TEAL_DARK).line([37.3, 9, 37.3, 16], 0.6, TEAL_DARK))
    g.box(-1, 4, 6.4, 14, 3, g.down(4, 18, '#83bcb6', TEAL)).box(52.6, 4, 6.4, 14, 3, g.down(4, 18, '#83bcb6', TEAL))
  },

  delivery(g) {
    // The loading bay with the back of a van
    g.box(0, 0, 46, 40, [6, 6, 0, 0], CREAM).box(2.4, 2.4, 41.2, 37.6, [4, 4, 0, 0], '#4a5670')
    for (let i = 0; i < 3; i++) g.box(2.4, 2.4 + i * 2.6, 41.2, 1.9, i ? 0 : [4, 4, 0, 0], '#8b99ad')
    g.box(6, 11, 34, 28.6, [5, 5, 2, 2], g.down(11, 40, '#ffffff', '#e3e6ec'))
    g.box(9, 14, 28, 19, 2, '#52475c').box(9, 28.6, 28, 4.4, [0, 0, 2, 2], '#6e6176')
    g.box(12, 21, 9.6, 9, 1.2, WOOD).box(15.6, 21, 2.2, 9, 0, '#f2d3a4').box(23, 24, 8, 6, 1, '#c98b55')
    g.box(6, 34.4, 34, 4, 1.4, STEEL_DARK).box(7, 29, 1.6, 4.4, 0.8, CORAL).box(37.4, 29, 1.6, 4.4, 0.8, CORAL).box(18.4, 35.4, 9, 2, 0.6, AMBER)
    g.box(9, 38.4, 6, 5, 1.8, '#3a3650').box(31, 38.4, 6, 5, 1.8, '#3a3650')
    g.alpha(0.2, () => g.oval(23, 43.6, 18, 1.8, SHADE))
  },
  deliveryFx(k, busy) {
    if (!busy) return
    const a = 0.5 + 0.5 * Math.sin(k.t * 9)
    for (const x of [7.8, 38.2]) {
      k.g.alpha(a, () => k.g.box(k.x + x - 0.8, k.y + 29, 1.6, 4.4, 0.8, '#ffd2c2'))
      k.glow(k.x + x, k.y + 31, 12 * a, '#ff9a86')
    }
  },
  parcel(g, c) {
    g.box(0, 0, 12, 9.4, 1.3, g.down(0, 9.4, '#e2ab73', '#cf935b')).box(0, 0, 12, 2.6, [1.3, 1.3, 0, 0], '#eec08f').box(4.6, 0, 2.8, 9.4, 0, c)
  },
  trophy(g, c) {
    g.alpha(0.2, () => g.oval(5.5, 11, 6, 0.8, SHADE))
    g.box(0, 1.6, 11, 9.4, 1.3, g.down(1.6, 11, '#e2ab73', '#cf935b')).box(0, 1.6, 11, 2.6, [1.3, 1.3, 0, 0], '#eec08f').box(4.2, 1.6, 2.6, 9.4, 0, c)
  },
  door(g) {
    g.box(0, 0, 22, 36, [6, 6, 0, 0], CREAM).box(2, 2, 18, 34, [4.4, 4.4, 0, 0], g.down(2, 36, '#f08a72', '#dd6a55'))
    g.box(5, 6, 12, 12, 3, '#cfe9ee').alpha(0.6, () => g.line([7.4, 14.6, 12.6, 8.6], 1.6, '#ffffff')).box(5, 22, 12, 9.6, 2, '#d1604c').dot(17, 20.4, 1.1, AMBER)
  },
  mug: (g) => g.ring(2.4, 0, 1.3, 0.8, '#ffffff').box(-2, -2.2, 4.2, 4.6, [0.6, 0.6, 1.4, 1.4], '#ffffff').box(-1.6, -2.1, 3.4, 0.9, 0.4, '#8a5a40'),
  critter(k, dir) {
    // A small robot that sweeps
    const { g, x, y, t } = k
    const eye = Math.sin(t * 1.3) > 0.94 ? 0.2 : 1
    g.oval(x, y, 7, 1.6, clear(SHADE, 0.18))
    g.box(x - 6, y - 6, 12, 5.4, [3.4, 3.4, 1.6, 1.6], g.down(y - 6, y, '#ffffff', '#cfd8e2')).box(x - 3.6 + dir * 1.4, y - 5, 7.2, 2.6, 1.3, NAVY)
    g.oval(x - 1.4 + dir * 1.8, y - 3.7, 0.6, 0.7 * eye, '#8ff0ff').oval(x + 1.2 + dir * 1.8, y - 3.7, 0.6, 0.7 * eye, '#8ff0ff')
    g.line([x - dir * 2, y - 6, x - dir * 2, y - 8], 0.6, NAVY).dot(x - dir * 2, y - 8.5, 0.9, CORAL)
  },
}

/* ───────────────────────── Office ───────────────────────── */

const OAK = '#f0b468'
const OAK_DARK = '#b5712e'
const BLUE = '#3f7de8'
const SLATE = '#3a4468'
const LEAF = '#3fb85a'
const GREY = '#d5deec'
const GREY_DARK = '#8c9ab8'
const mix = (a, b, f) => a + (b - a) * f

/** A row of books from x, standing on y. */
function books(g, x, y, list) {
  for (const [w, h, c] of list) {
    g.box(x, y - h, w, h, 0.5, c)
    g.plain(() => g.box(x + 0.5, y - h + 1.2, w - 1, 0.8, 0, 'rgba(255, 255, 255, 0.6)'))
    x += w + 0.3
  }
}

const office = {
  id: 'office',
  name: 'Office',
  night: '#7480b4',
  lamp: '#ffe0a0',
  sign: '#5566c8',
  plate: ['#ffffff', '#c3cee2', '#26345e'],
  paint: {
    mat: 'rgba(80, 110, 220, 0.24)', dash: '#ffffff', column: ['#ffffff', '#c3cee2'], board: ['#3f8f5f', '#2f7048'], shelf: ['#f0b468', '#b5712e'],
    rug: '#ffb82e', sheet: ['#ffffff', '#d3dbee'], arch: '#46568c', rung: '#ffffff',
  },
  machineName: 'The big copier',
  shelfName: 'Awards won',
  words: {
    arriving: 'Hanging up the coat', reading: 'Going through papers', thinking: 'Thinking it over', writing: 'Typing', testing: 'Stamping forms',
    queueing: 'In line for the copier', machine: 'Taming the copier', delivering: 'To the mail room', waiting: 'Coffee while it runs',
    stuck: 'Stuck', finished: 'Off work', gone: 'Left the office', asleep: 'Dozing',
  },

  outfit(l, boss) {
    const c = l.accent
    if (boss)
      return {
        top: '#3c4a86', sleeve: '#3c4a86', legs: '#2f3a68', shoes: '#241c34', covers: false,
        body: (g, p, w, behind) => {
          if (behind) return
          const x = p.turn * 1.4
          g.shape((q) => { q.moveTo(x - 2.8, -14.8); q.lineTo(x + 2.8, -14.8); q.lineTo(x, -7) }, '#ffffff')
          g.shape((q) => { q.moveTo(x - 1, -14); q.lineTo(x + 1, -14); q.lineTo(x + 1.6, -9.2); q.lineTo(x, -7.6); q.lineTo(x - 1.6, -9.2) }, c)
          g.plain(() => g.dot(x + 3, -10.4, 1, AMBER))
        },
      }
    const style = l.hat % 3
    return {
      top: style === 1 ? c : '#ffffff', sleeve: style === 1 ? c : '#ffffff', legs: ['#4a5a94', '#6a5674', '#40627e'][style], shoes: '#33284a', covers: false,
      body: (g, p, w, behind) => {
        const x = p.turn * 1.4
        g.box(-w / 2, -6, w, 1.7, 0.4, '#5a3a24')
        if (style === 0) {
          // Waistcoat and tie
          g.box(-w / 2, -14, w, 8.2, [3, 3, 0.6, 0.6], c)
          if (behind) return
          g.shape((q) => { q.moveTo(x - 2.6, -14.8); q.lineTo(x + 2.6, -14.8); q.lineTo(x, -8.4) }, '#ffffff')
          g.shape((q) => { q.moveTo(x - 0.9, -14); q.lineTo(x + 0.9, -14); q.lineTo(x + 1.4, -9.8); q.lineTo(x, -8.4); q.lineTo(x - 1.4, -9.8) }, SLATE)
        } else if (style === 1) {
          // A jumper with a stripe
          g.plain(() => g.box(-w / 2 + 0.5, -11, w - 1, 2, 0, shade(c, 0.55)))
          if (!behind) g.box(x - 2.8, -15.2, 5.6, 1.9, 0.9, shade(c, 0.25))
        } else {
          // Shirt, braces and a wide tie
          for (const s of [-1, 1]) g.line([x + s * 2.9, -14.4, x + s * 2.6, -6.4], 1.3, c)
          if (behind) return
          g.shape((q) => { q.moveTo(x - 1, -14.4); q.lineTo(x + 1, -14.4); q.lineTo(x + 1.7, -9); q.lineTo(x, -7.4); q.lineTo(x - 1.7, -9) }, c)
        }
      },
      hat: (g, p, behind) => {
        if (l.hat === 5) hat(g, 'muffs', c, p, behind)
        // A pencil behind the ear
        else if (l.hat === 3 && !behind) g.line([6.4 - p.turn * 3, -22, 9.6 - p.turn * 3, -26], 1.1, '#ffc02e')
        else if (l.hat === 4 && !behind) g.shape((q) => { q.moveTo(-6.6, -24.6); q.quadraticCurveTo(p.turn * 3, -19.6, 6.6, -24.6); q.quadraticCurveTo(p.turn * 4, -22.6, -6.6, -24.6) }, c)
      },
    }
  },

  // Tall square windows with a blind
  pane: (c, x, y, w, h, grow) => c.roundRect(x - 1, y - 2, w + 2, h + 3, 1.4 + grow * 0.5),
  curtain(g, x, y, w) {
    g.inked(0.6, () => { for (let i = 0; i < 4; i++) g.box(x - 1, y - 2 + i * 2.7, w + 2, 2.4, 0.4, i % 2 ? '#dbe5f6' : '#ffffff') })
    g.line([x + w - 2, y + 8, x + w - 2, y + 15], 0.5, SLATE).dot(x + w - 2, y + 15.6, 1.1, AMBER)
  },
  frame: '#ffffff',
  outside: { hill: '#66c065', far: '#a7d0f2', roof: '#7f92d0' },
  room: { back: ['#e8f0ff', '#b9ccf4'], floor: OAK, rail: SLATE },

  wall(g, x, y, w, h) {
    // Striped wallpaper over wooden panels
    g.box(x, y, w, h, 0, g.fade(y, y + h, '#ffe7a6', '#ffd982'))
    for (let i = 0; i < w; i += 12) g.box(x + i, y, Math.min(6, w - i), h, 0, 'rgba(255, 250, 220, 0.6)')
    g.box(x, y, w, 5, 0, '#ffffff').box(x, y + 3.4, w, 1.6, 0, '#cbd5e8').box(x, y + 5, w, 0.9, 0, '#8a6a2a')
    // Hanging lamps
    g.inked(0.8, () => {
      for (let i = 46; i < w - 20; i += 92) {
        g.line([x + i, y + 5, x + i, y + 8.4], 0.9, SLATE)
        g.shape((q) => { q.moveTo(x + i - 6, y + 14.4); q.quadraticCurveTo(x + i - 5, y + 7.6, x + i, y + 7.6); q.quadraticCurveTo(x + i + 5, y + 7.6, x + i + 6, y + 14.4) }, '#4fbf6a').oval(x + i, y + 14.4, 3, 1.2, '#fffbd0')
        g.plain(() => g.oval(x + i - 2.4, y + 10.6, 1, 1.8, 'rgba(255, 255, 255, 0.6)', 0.4))
      }
    })
    const top = y + h - 18
    g.box(x, top, w, 18, 0, '#d08a42')
    for (let i = 3; i < w; i += 24) {
      const b = Math.min(18, w - i - 3)
      if (b < 6) continue
      g.box(x + i, top + 4, b, 10.4, 1, '#8f5520').box(x + i + 0.8, top + 4.8, b - 0.8, 9.6, 0.8, '#e6a458').box(x + i + 0.8, top + 4.8, b - 0.8, 1, 0.5, '#ffd096')
    }
    g.box(x, top - 1.4, w, 3.4, 0, '#7a4418').box(x, top - 0.9, w, 2.4, 0, '#f0b468').box(x, top - 0.7, w, 0.8, 0, '#ffe0b0').box(x, y + h - 2, w, 2, 0, '#7a4418')
  },

  floor(g, x, y, w, h) {
    // Carpet tiles laid cornerwise, two blues
    g.box(x, y, w, h, 0, '#7d95cf')
    const tw = 38
    const th = 18
    g.inside((c) => c.rect(x, y, w, h), () => {
      for (let j = -1; j * th * 0.5 < h + th; j++)
        for (let i = -1; i * tw < w + tw; i++) {
          const cx = i * tw + Math.floor(x / tw) * tw + (j % 2 ? tw / 2 : 0)
          const cy = y + j * th * 0.5
          g.shape((c) => { c.moveTo(cx, cy - th * 0.48); c.lineTo(cx + tw * 0.48, cy); c.lineTo(cx, cy + th * 0.48); c.lineTo(cx - tw * 0.48, cy) }, j % 2 ? '#93abe0' : '#a5bbea')
          g.alpha(0.35, () => { for (const [a, b] of [[-7, 0], [0, -3], [7, 0], [0, 3]]) g.line([cx + a - 1, cy + b, cx + a + 1, cy + b], 0.6, j % 2 ? '#b8caf2' : '#7f98d4') })
        }
      g.box(x, y, w, h, 0, g.fade(y, y + h, 'rgba(255, 255, 255, 0.1)', 'rgba(40, 50, 120, 0.16)'))
    })
    g.box(x, y + 1.2, w, 1.6, 0, '#4a5a94')
  },

  decor: [
    [26, (g) => {
      // A big clock
      g.dot(13, 14, 11.6, SLATE).dot(13, 14, 9.4, '#ffffff')
      g.plain(() => { for (let i = 0; i < 12; i++) g.dot(13 + Math.cos(i * 0.5236) * 7.4, 14 + Math.sin(i * 0.5236) * 7.4, i % 3 ? 0.55 : 1.05, INK); g.line([13, 14, 13, 8], 1.3, INK).line([13, 14, 17.4, 16.2], 1.3, INK).dot(13, 14, 1.3, CORAL).oval(9.6, 9, 2.6, 1.3, 'rgba(160, 200, 255, 0.55)', -0.7) })
    }],
    [32, (g) => {
      // A cork board
      g.box(0, 3, 32, 24, 2, OAK_DARK).box(1.8, 4.8, 28.4, 20.4, 1, '#e6a86a')
      for (const [x, y, c, r] of [[3.6, 7, '#ffe36a', -0.06], [12, 6.4, '#8fd4ff', 0.05], [21, 7, '#ffffff', -0.03], [4.4, 16, '#ffa8c8', 0.05], [13, 16.4, '#a8ec8a', -0.05]]) {
        g.ctx.save(); g.ctx.translate(x, y); g.ctx.rotate(r)
        g.box(0, 0, 7, 7, 0.4, c).plain(() => g.box(1.2, 2.4, 4.6, 0.7, 0.3, 'rgba(50, 40, 80, 0.5)').box(1.2, 4.2, 3.2, 0.7, 0.3, 'rgba(50, 40, 80, 0.5)').dot(3.5, 0.6, 0.9, CORAL))
        g.ctx.restore()
      }
      g.box(22, 16, 7, 8, 0.4, '#ffffff').plain(() => g.box(23, 20.6, 1.4, 2.4, 0, '#4fce4a').box(25, 19, 1.4, 4, 0, BLUE).box(27, 17.4, 1.2, 5.6, 0, CORAL))
    }],
    [24, (g) => {
      // The worker of the month
      g.box(1, 2, 22, 26, 2, AMBER).box(3.4, 4.4, 17.2, 15, 1, '#bfe6ff')
      g.dot(12, 12.4, 4, '#f7c9a3').shape((c) => { c.moveTo(5.6, 19.4); c.quadraticCurveTo(12, 13.4, 18.4, 19.4) }, CORAL)
      g.plain(() => { g.dot(10.6, 12.2, 0.7, INK).dot(13.4, 12.2, 0.7, INK).curve(10.4, 14, 12, 15.4, 13.6, 14, 0.7, INK).box(5, 21.6, 14, 4, 1, '#ffffff').box(7, 23.1, 10, 1, 0.5, SLATE) })
      star(g, 12, 7, 2.6, '#ffe45e')
    }],
  ],

  bench(g) {
    g.alpha(0.3, () => g.oval(23, 20.4, 25, 2.4, SHADE))
    g.box(1.4, 6, 43.2, 14.4, [0, 0, 2.6, 2.6], g.down(6, 20, '#ffffff', GREY, '#b3c0da'))
    // Drawers at the right
    g.box(34, 8.6, 9, 4.6, 0.8, '#eef3fc').box(34, 14, 9, 4.6, 0.8, '#eef3fc')
    g.plain(() => g.box(2, 7, 42, 1.5, 0, 'rgba(40, 50, 100, 0.35)').box(36.6, 16, 3.8, 0.9, 0.4, SLATE))
    g.box(-1.2, 3.6, 48.4, 4.4, [0, 0, 2.2, 2.2], '#9a5c22').box(-1.2, -1.4, 48.4, 7, [3.4, 3.4, 1, 1], g.down(-1, 6, '#ffcf8c', OAK))
    g.grain(0, -0.6, 46, 5.6, '#a55f1f', 8).gloss(1, -0.7, 44, 1.6, 0.8, 0.75)
  },
  props(g) {
    // Letter trays and a cactus
    for (const y of [-0.6, -4]) g.box(0.6, y, 12, 2.8, 0.8, SLATE).box(1.8, y - 1.5, 9.8, 1.9, 0.3, '#ffffff')
    g.box(37, -2, 7, 4.8, [0.8, 0.8, 2, 2], CORAL).box(38.2, -9.4, 4.6, 8, 2.3, LEAF).box(42.4, -7.4, 2.6, 3.6, 1.2, LEAF)
    g.plain(() => { for (const [x, y] of [[39.6, -7], [41.4, -5], [39.6, -3.4]]) g.line([x - 0.5, y, x + 0.5, y], 0.5, '#d6ffd0'); g.dot(40.4, -9.8, 1.3, '#ff8ac0') })
  },
  lampSpot: [6, -12],
  things: [
    (g) => {
      // Filing cabinets
      g.alpha(0.28, () => g.oval(23, 32.4, 22, 2.2, SHADE))
      for (const [x, c] of [[3, '#7ea0e6'], [23.4, '#5fc07a']]) {
        g.box(x, 4, 19.4, 28.4, 1.6, g.across(x, x + 20, shade(c, 0.3), c, shade(c, -0.2)))
        for (const y of [6.4, 14.8, 23.2]) g.box(x + 1.8, y, 15.8, 7, 0.9, shade(c, 0.28)).box(x + 6.4, y + 2.6, 6.4, 1.9, 0.8, GREY)
      }
      g.box(5, -0.4, 10, 5, 0.6, '#ffffff').box(26, -2, 13, 6, 1, AMBER).plain(() => g.box(28, 0, 9, 1.2, 0.5, '#8a5a10').box(6.4, 1.4, 7, 0.8, 0.3, '#a9b6d2'))
    },
    (g) => {
      // Water cooler and paper bin
      g.alpha(0.28, () => g.oval(22, 32.4, 18, 2.2, SHADE))
      g.box(9.6, -3, 12.6, 14, [4.4, 4.4, 2, 2], g.across(10, 22, '#dff5ff', '#7fcdf6', '#4aa8e2')).box(7.6, 9.4, 16.6, 23, 2.2, g.across(8, 24, '#ffffff', GREY, GREY_DARK)).box(10.6, 13, 10.6, 7, 1, '#aebdd8').box(12, 13.2, 2.4, 3, 0.6, BLUE).box(17.4, 13.2, 2.4, 3, 0.6, CORAL)
      g.plain(() => g.dot(14, 4, 1.1, '#ffffff').dot(18, 1, 0.8, '#ffffff').dot(17, 6.4, 0.7, '#ffffff').box(11, -0.8, 1.6, 8, 0.8, 'rgba(255, 255, 255, 0.8)'))
      for (const [x, y, r] of [[31, 18.6, 2.8], [36, 17.6, 3], [39, 19.6, 2.2]]) g.dot(x, y, r, '#ffffff')
      g.shape((c) => { c.moveTo(27.4, 20); c.lineTo(42, 20); c.lineTo(40, 32.4); c.lineTo(29.4, 32.4) }, GREY_DARK)
    },
    (g) => {
      // A round table with two chairs
      g.alpha(0.28, () => g.oval(23, 32.4, 24, 2.2, SHADE))
      for (const [x, c] of [[-0.6, CORAL], [36.6, AMBER]]) g.line([x + 2, 22, x + 1, 32], 1.7, GREY_DARK).line([x + 8, 22, x + 9, 32], 1.7, GREY_DARK).box(x, 7, 10, 13, [4, 4, 1.6, 1.6], c).box(x - 0.6, 18.4, 11.2, 4.4, 1.8, shade(c, 0.2))
      g.box(21, 18, 4, 13, 0.6, GREY_DARK).oval(23, 31.4, 7.6, 1.9, GREY_DARK).oval(23, 19.2, 15.4, 4.8, OAK_DARK).oval(23, 17.4, 15.4, 4.8, OAK)
      g.box(15, 12.8, 10, 4.4, 0.6, '#ffffff').box(28, 11.4, 4.2, 5.4, [0.6, 0.6, 1.4, 1.4], '#ffffff').plain(() => g.oval(30.1, 12.4, 1.6, 0.6, '#6a3a20').box(16.6, 14.2, 6.4, 0.8, 0.3, BLUE))
    },
    (g) => {
      // An old computer on a stand: a deep screen, a tower, a keyboard
      g.alpha(0.28, () => g.oval(23, 32.4, 22, 2.2, SHADE))
      g.box(2, 20.6, 34, 3.2, 1, OAK).box(4, 23, 4, 9.4, 0.6, OAK_DARK).box(29, 23, 4, 9.4, 0.6, OAK_DARK)
      g.box(6, -3, 24, 19.6, 3, g.down(-3, 17, '#fff6de', '#ead9b4')).box(9, -0.4, 18, 13, 2, '#1c3a8c').box(13, 16, 10, 3, 0.8, '#d8c49a').box(5, 18.6, 24, 2.6, 0.8, '#fff6de')
      g.plain(() => { g.box(10.4, 1.4, 9, 1.2, 0.5, '#7df6ff').box(10.4, 4, 13, 1.2, 0.5, '#7df6ff').box(10.4, 6.6, 6, 1.2, 0.5, '#ffe45e').dot(26.8, 14.6, 0.8, '#54e84a'); g.gloss(10, 0.2, 16, 4, 1.4, 0.3) })
      g.box(37, 8, 8.4, 24.4, 1.4, g.across(37, 46, '#fff6de', '#ead9b4')).box(38.6, 10.4, 5.2, 2, 0.4, '#b9a67c').box(38.6, 14, 5.2, 2, 0.4, '#b9a67c').plain(() => g.dot(41.2, 20, 1.2, '#54e84a'))
    },
    (g) => {
      // A rubber plant
      g.alpha(0.28, () => g.oval(23, 32.4, 11, 2.2, SHADE)).line([23, 24, 23, 6], 1.9, OAK_DARK)
      for (const [y, a, l, c] of [[21, -1.2, 12, '#2f9a4c'], [21, 1.2, 12, '#2f9a4c'], [15, -0.95, 13, LEAF], [15, 0.95, 13, LEAF], [9, -0.5, 12, '#62d478'], [9, 0.55, 12, '#62d478'], [7, 0, 12, '#8aea94']]) leaf(g, 23, y, a, l, 4.2, c)
      g.box(15.4, 21, 15.2, 11.6, [1.4, 1.4, 4, 4], g.across(15, 31, '#ffffff', GREY, GREY_DARK)).box(14.4, 20, 17.2, 3, 1.2, '#ffffff')
    },
    (g) => {
      // A bookcase
      g.alpha(0.28, () => g.oval(23, 32.4, 21, 2.2, SHADE)).box(4, -4, 38, 36.4, 1.8, g.across(4, 42, '#ffcf8c', OAK, '#d0843a')).box(6.6, -1.4, 32.8, 31.4, 1, '#8f5520')
      books(g, 7.6, 8.4, [[3, 7.6, BLUE], [2.6, 6.6, CORAL], [3.2, 8, AMBER], [2.6, 7, LEAF], [3, 7.8, '#9a55ea']])
      g.dot(32.6, 4.6, 3.6, '#5cc8ff').box(30.4, 7, 4.4, 1.6, 0.6, OAK).plain(() => g.oval(31.4, 3.4, 1.4, 1, '#66c065'))
      books(g, 20, 19, [[3, 7.8, CORAL], [2.8, 7, '#14b3b0'], [3.2, 8.4, AMBER], [2.8, 7.4, BLUE], [3, 8, '#ff62a8']])
      g.box(8, 12, 10, 7, 0.8, '#ffffff').plain(() => g.box(9.2, 13.2, 7.6, 4.6, 0.4, '#8fd4ff'))
      for (const y of [8.4, 19]) g.box(6, y, 34, 2.2, 0.6, OAK)
      g.box(8.4, 22.6, 13, 7.6, 1, BLUE).box(24, 22.6, 13, 7.6, 1, AMBER).plain(() => g.box(12.4, 25.4, 5, 1.6, 0.8, '#ffffff').box(28, 25.4, 5, 1.6, 0.8, '#ffffff'))
    },
  ],

  sofa(g) {
    g.alpha(0.3, () => g.oval(29, 20.6, 31, 2.4, SHADE))
    for (const x of [5, 51]) g.box(x, 16, 3, 5, 0.8, OAK_DARK)
    g.box(1, -2, 27.6, 15, [4.6, 4.6, 1, 1], g.down(-2, 13, '#8fb2ff', BLUE)).box(29.4, -2, 27.6, 15, [4.6, 4.6, 1, 1], g.down(-2, 13, '#8fb2ff', BLUE))
    g.box(2.6, 8, 26.2, 9.6, 2.8, g.down(8, 18, '#a9c4ff', '#5f94f2')).box(29.4, 8, 26.2, 9.6, 2.8, g.down(8, 18, '#a9c4ff', '#5f94f2'))
    g.box(-2, 4.6, 7, 13.4, 3, '#3568d0').box(53, 4.6, 7, 13.4, 3, '#3568d0').box(42, -0.6, 10.4, 9.6, 2.4, AMBER)
    g.plain(() => g.box(4, -0.6, 21, 1.6, 0.8, 'rgba(255, 255, 255, 0.5)').box(-0.6, 6, 4.2, 1.4, 0.7, 'rgba(255, 255, 255, 0.45)').box(54.4, 6, 4.2, 1.4, 0.7, 'rgba(255, 255, 255, 0.45)'))
  },
  delivery(g) {
    // Pigeon holes and a counter
    g.box(0, -1, 46, 29, 2.4, OAK).box(2, 1, 42, 25, 1, '#8f5520')
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const x = 3 + i * 10.2
        const y = 2 + j * 8.1
        g.box(x, y, 9.4, 7.2, 0.6, '#6b3d14')
        if ((i * 3 + j * 5) % 4 < 2) g.box(x + 1, y + 2.2, 7.4, 5, 0.4, '#ffffff').plain(() => g.line([x + 1.4, y + 2.8, x + 4.7, y + 5, x + 8, y + 2.8], 0.6, '#7f8fb4').dot(x + 7.2, y + 5.8, 0.6, CORAL))
      }
    g.alpha(0.3, () => g.oval(23, 45.4, 24, 2, SHADE))
    g.box(1, 32, 44, 13.4, [0, 0, 2.4, 2.4], g.down(32, 46, '#ffffff', GREY, '#b3c0da')).box(-1.4, 28, 48.8, 5.4, 1.8, '#ffcf8c')
    g.box(10, 21.6, 20, 7.4, 1.4, CORAL).plain(() => g.box(12.4, 23.4, 15.2, 1.7, 0.8, '#5a1712').box(11, 22, 18, 1, 0.5, 'rgba(255, 255, 255, 0.5)'))
    g.box(15, 35.4, 16, 6.8, 1, '#ffffff').plain(() => g.line([16, 36.4, 23, 39.8, 30, 36.4], 0.8, BLUE))
  },
  deliveryFx(k, busy) {
    if (!busy) return
    const f = (k.t * 1.1) % 1
    k.g.inked(0.7, () => k.g.box(k.x + 14, k.y + 8 + f * 12, 12, 7.4, 0.6, '#ffffff')).plain(() => k.g.line([k.x + 14.6, k.y + 8.8 + f * 12, k.x + 20, k.y + 12.4 + f * 12, k.x + 25.4, k.y + 8.8 + f * 12], 0.7, BLUE))
  },
  parcel(g, c) {
    g.box(-0.4, 0.4, 12.8, 9, 1, g.down(0, 9, '#ffffff', '#dfe7f6')).plain(() => g.line([0.6, 1.4, 6, 5.6, 11.4, 1.4], 0.8, '#7f8fb4')).dot(6, 6, 2, c)
  },
  trophy(g, c) {
    g.alpha(0.25, () => g.oval(5.5, 11.2, 5.4, 0.9, SHADE))
    g.ring(1.8, 2.8, 1.7, 1, '#e8971a').ring(9.2, 2.8, 1.7, 1, '#e8971a').box(1.8, -0.8, 7.4, 6.6, [0.8, 0.8, 3.6, 3.6], g.across(2, 9, '#fff0a0', AMBER, '#e8971a')).box(1.6, 7.4, 7.8, 3.8, 0.8, c).box(4.4, 5, 2.2, 3, 0.4, '#e8971a')
    g.plain(() => g.box(3, 0.2, 1.2, 3.6, 0.6, '#ffffff'))
  },
  door(g) {
    g.box(-1, -1, 24, 37, [3, 3, 0, 0], '#ffffff').box(1.6, 1.6, 18.8, 34.4, [1.4, 1.4, 0, 0], g.across(2, 20, '#8fb2ff', BLUE, '#3568d0'))
    g.box(4.6, 5, 12.8, 12.6, 1.4, '#c9ecff').plain(() => g.line([7, 14.6, 12, 7.4], 1.8, '#ffffff')).box(4.6, 21.4, 12.8, 10.6, 1.4, '#3568d0').dot(17.4, 19.6, 1.3, AMBER)
  },
  mug: (g) => g.ring(2.6, 0, 1.3, 1, AMBER).box(-2.2, -2.4, 4.6, 5, [0.6, 0.6, 1.4, 1.4], AMBER).plain(() => g.box(-1.6, -2, 3.4, 1, 0.4, '#6a3a20')),
  critter(k, dir) {
    // A paper plane
    const { g, x, y, t } = k
    g.plain(() => g.oval(x, y, 5, 1.2, clear(SHADE, 0.16)))
    g.ctx.save()
    g.ctx.translate(x, y - 30 - Math.sin(t * 1.8) * 5)
    g.ctx.rotate(Math.cos(t * 1.8) * 0.2 * -dir)
    g.ctx.scale(dir, 1)
    g.shape((c) => { c.moveTo(9, 0); c.lineTo(-8, -6); c.lineTo(-4, 0.6) }, '#ffffff').shape((c) => { c.moveTo(9, 0); c.lineTo(-4, 0.6); c.lineTo(-6, 5) }, '#b9cbf2')
    g.ctx.restore()
  },

  poses: {
    writing: (t) => ({ lx: -4.6 + Math.sin(t * 3.1) * 1.2, ly: -9.2 - Math.max(0, Math.sin(t * 17)) * 1.6, rx: 4.6 + Math.sin(t * 2.3) * 1.2, ry: -9.2 - Math.max(0, Math.sin(t * 17 + 2.4)) * 1.6, lookX: Math.sin(t * 0.8), lookY: 0.8, smile: t % 7 > 5.6 ? 1 : 0.3, squash: Math.sin(t * 17) * 0.012 }),
    // The stamp: ink, aim, bang
    testing: (t) => {
      const c = t % 1.7
      const up = c < 0.9 ? Math.sin(Math.min(1, c / 0.6) * Math.PI * 0.5) : Math.max(0, 1 - (c - 0.9) / 0.1)
      const down = c > 1 && c < 1.5 ? 1 : 0
      return { lx: -6, ly: -9, rx: 3.6, ry: -9.6 - up * 13, lookX: 0.4, lookY: 0.9, lean: down * 0.05, squash: down * 0.07 - up * 0.04, brow: up > 0.6 ? 0.8 : -0.4, mouth: down * 0.5 }
    },
  },
  work(k) {
    const { g, x, y, t, state, tool } = k
    if (state === 'writing') {
      const lift = (1 - tool) * 4
      g.box(x - 8.4, y - 13.2 + lift, 16.8, 8.8, [1.8, 1.8, 0.6, 0.6], g.down(y - 13, y - 4, '#ffffff', '#c3cee2')).dot(x, y - 8.8 + lift, 1.6, BLUE).box(x - 9.6, y - 5, 19.2, 1.8, 0.8, GREY_DARK)
      k.glow(x, y - 16, 15, '#cfe6ff')
      for (let i = 0; i < 3; i++) {
        // Letters fly off as they are typed
        const f = (t * 0.6 + i / 3) % 1
        if (tool > 0.8) k.say('abcdefghk{}+='[(Math.floor(t * 0.6 + i / 3) * 5 + i * 3) % 13], x + 12 + i * 3 + f * 2, y - 14 - f * 15, 5, Math.sin(f * Math.PI) * 0.9)
      }
    } else if (state === 'testing') {
      const c = t % 1.7
      const [hx, hy] = k.hand
      for (let i = 2; i >= 0; i--) g.box(x - 7 + i * 0.7, y - 9.4 - i * 0.7 + (1 - tool) * 3, 14, 3.6, 0.4, '#ffffff')
      if (c > 1.02) g.plain(() => g.oval(x + 3, y - 9.4, 2.6, 0.9, '#f4371f'))
      g.box(x - 15, y - 9, 6, 2.6, 0.8, CORAL)
      g.box(hx - 1.2, hy - 1, 2.4, 4, 0.8, OAK).box(hx - 2.8, hy + 2.6, 5.6, 2.4, 0.7, SLATE)
      if (c > 1 && c < 1.2) g.plain(() => { for (const s of [-1, 1]) g.line([x + 3 + s * 5, y - 11, x + 3 + s * 7.6, y - 13], 0.9, '#ffffff') })
    } else if (state === 'stuck') {
      // The computer has crashed: a blue screen that blinks
      g.box(x + 2, y - 17.4, 12.4, 10, 1.6, '#fff6de').box(x + 3.4, y - 16.2, 9.6, 6.8, 0.8, t % 1.2 < 0.8 ? '#2f55e0' : '#1a2f8a').box(x + 5.6, y - 7.6, 5.4, 1.6, 0.5, '#d8c49a')
      g.plain(() => g.dot(x + 6.4, y - 14, 0.7, '#ffffff').dot(x + 10, y - 14, 0.7, '#ffffff').curve(x + 6, y - 10.8, x + 8.2, y - 12.8, x + 10.4, y - 10.8, 0.7, '#ffffff'))
    }
  },
  sheet(g, t) {
    // A folder full of papers; now and then one is turned
    g.box(-8.4, -5, 16.8, 10.4, 1, AMBER).box(-7.2, -5.8, 14.4, 9.8, 0.6, '#ffffff')
    g.plain(() => { g.box(-5.6, -4.2, 6, 1.3, 0.6, BLUE); for (let i = 0; i < 3; i++) g.box(-5.6, -1.6 + i * 1.8, 11 - i * 2.4, 0.9, 0.4, '#9fb0d0') })
    const f = (t * 0.24) % 1
    if (f < 0.16) g.shape((c) => { const s = 7.2 - (f / 0.16) * 14.4; c.moveTo(7.2, -5.8); c.quadraticCurveTo(s, -9.4, s, 3.4); c.lineTo(7.2, 4) }, '#e8eefa')
  },

  spots: { pile: [-26, 4], slot: [-13, 4], panel: [-2, 6], door: [14, 10], gauge: [-2, 7], tray: [22, 12], watch: [-16, 11] },
  faces: { pile: -1, tray: -1 },
  carry: ['ream', 'stack'],
  still: { at: 'slot', held: 'ream', load: 0 },

  /** Paper goes down with the work; every now and then a sheet gets stuck. */
  tick(rig, dt, on) {
    rig.out = ((rig.out ?? 0) + (on && !rig.jam ? dt * (0.35 + rig.flare * 0.8) : 0)) % 1
    rig.scan = Math.max(0, (rig.scan ?? 0) - dt / 2)
    rig.fright = Math.max(0, (rig.fright ?? 0) - dt)
    if (!on) rig.jam = 0
    else if (!rig.jam && rig.flare < 0.2 && Math.random() < dt / 26) rig.jam = 1
  },
  jolt: (rig, t, heat) => heat * (rig.jam ? Math.sin(t * 46) * 0.45 : Math.sin(t * 30) * 0.12 * (0.4 + rig.flare)) + (rig.fright > 0 ? Math.sin(t * 50) * rig.fright * 1.6 : 0),

  machine(g) {
    g.alpha(0.35, () => g.oval(37, 67.8, 41, 3.4, SHADE))
    // Reams of paper against the wall
    for (const [x, y, c] of [[-42, 58, BLUE], [-41, 51.4, CORAL], [-42.4, 44.8, BLUE]]) g.box(x, y, 18, 7, 0.8, '#ffffff').box(x, y + 1.8, 18, 3.4, 0, c).plain(() => g.box(x + 5, y + 2.7, 8, 1.4, 0.6, '#ffffff'))
    g.box(-44, 64.6, 22, 3, 0.8, OAK)
    // The server on its back
    g.box(58, 20, 17, 46, 2.4, g.across(58, 75, '#6a7bb8', '#46568c', '#33406e'))
    g.plain(() => { for (let i = 0; i < 6; i++) g.box(61, 24 + i * 6.6, 11.4, 4.6, 1, '#1d2748') })
    // The body
    g.box(6, 62, 10, 5.6, 1.4, SLATE).box(48, 62, 10, 5.6, 1.4, SLATE)
    g.box(2, 15, 60, 49, 6, g.across(2, 62, '#ffffff', '#fff3d6', '#f1ddb0', '#d9bf88'))
    g.plain(() => g.box(5, 17.4, 40, 2.4, 1.2, 'rgba(255, 255, 255, 0.95)').box(2.6, 58.6, 58.8, 1.2, 0, '#c9a868'))
    // Feed slot at the left, tray under the mouth
    g.box(-8, 42.6, 12, 4, 1.4, SLATE).box(-7, 40.6, 9, 2.4, 0.5, '#ffffff')
    // Keys
    g.box(4.4, 24, 9, 11.4, 1.4, SLATE)
    g.plain(() => { for (let i = 0; i < 6; i++) g.box(5.7 + (i % 3) * 2.4, 29.4 + (i > 2 ? 2.8 : 0), 1.7, 1.9, 0.4, i === 5 ? '#54e84a' : '#dfe7f6') })
  },
  machineFx(k, on, heat, rig) {
    const { g, x, y, t } = k
    const jam = Boolean(rig.jam) && on
    // Lights of the server
    for (let i = 0; i < 6; i++)
      for (let d = 0; d < 4; d++) {
        const v = Math.sin(t * (1 + heat * 8) + i * 2.3 + d * 1.7) > (heat > 0.3 ? 0 : 0.8)
        g.plain(() => g.dot(x + 62.8 + d * 2.6, y + 26.3 + i * 6.6, 0.85, v ? (jam ? '#ff5a3c' : ['#54e84a', '#ffc021', '#5cd8ff'][(i + d) % 3]) : '#3a4672'))
      }
    // The lid, with light under it while it scans
    const up = rig.lever ?? 0
    const sweep = rig.scan > 0 ? 1 - rig.scan : -1
    if (up > 0.03 || sweep >= 0) g.box(x + 4, y + 12.4, 56, 3, 0.8, '#5cd8ff')
    g.ctx.save()
    g.ctx.translate(x + 62, y + 14.4)
    g.ctx.rotate(up * 0.62)
    g.box(-62, -7.4, 63, 7, 2.2, g.down(-7.4, 0, '#8fa0d8', '#5566a8')).plain(() => g.box(-59, -6.2, 46, 1.5, 0.7, 'rgba(255, 255, 255, 0.55)'))
    g.ctx.restore()
    if (sweep >= 0) {
      const sx = x + 6 + sweep * 50
      g.plain(() => g.box(sx - 3, y + 11.4, 6, 4.4, 2, '#ffffff'))
      k.shine(sx, y + 12, 22, '#9fecff', 0.75)
      k.glow(sx, y + 12, 34, '#c4f4ff')
      k.bloom(sx, y + 12, 24, '#8fe8ff')
    }
    // Its face. The eyes follow whoever is there
    const look = Math.max(-1, Math.min(1, ((rig.who ?? -10) - 34) / 34))
    const shut = !on ? 0.12 : t % 3.9 < 0.13 ? 0.1 : 1
    const wide = 1 + (rig.fright > 0 ? 0.25 : 0)
    for (const s of [-1, 1]) {
      const ex = x + 35 + s * 9.4
      const ey = y + 27.4
      g.oval(ex, ey, 7 * wide, 7 * wide * Math.max(0.16, shut), on ? '#ffffff' : '#b9c4da')
      if (shut > 0.5) {
        if (jam) g.plain(() => { const r = 3; const a = t * 5 * s; g.curve(ex + Math.cos(a) * r, ey + Math.sin(a) * r, ex, ey - r, ex - Math.cos(a) * r, ey - Math.sin(a) * r, 1.2, CORAL).dot(ex, ey, 1.1, CORAL) })
        else g.plain(() => g.dot(ex + look * 2.8, ey + 1.2, 3.2, INK).dot(ex + look * 2.8 - 1, ey, 1.2, '#ffffff'))
      }
      if (on) g.line([ex - s * -5.6, y + 18.6 + (jam ? -1.6 : 0.6) , ex - s * 4.4, y + 18.6 + (jam ? 2.2 : 0)], 1.9, jam ? '#c8341c' : SLATE)
    }
    // Mouth: a slot with rollers; the copy comes out like a tongue
    g.box(x + 16, y + 37.4, 38, 6.4, 3, '#33284a')
    g.plain(() => { for (let i = 0; i < 6; i++) g.box(x + 19 + i * 5.7, y + 37.8, 3.6, 1.8, 0.8, '#ffffff') })
    if (jam) {
      // Crumpled paper
      g.shape((c) => { c.moveTo(x + 20, y + 41); c.lineTo(x + 24, y + 46.6 + Math.sin(t * 20)); c.lineTo(x + 28, y + 43); c.lineTo(x + 33, y + 48); c.lineTo(x + 38, y + 43.4); c.lineTo(x + 43, y + 47 - Math.sin(t * 20)); c.lineTo(x + 49, y + 41) }, '#ffffff')
      if (k.every(3)) k.smoke(x + 20 + Math.random() * 30, y + 36, '#6b6480', 0.8)
    } else if (on) {
      const o = rig.out
      const long = o < 0.8 ? o / 0.8 : 0
      if (long > 0.04) g.box(x + 21, y + 41, 28, long * 10, [0, 0, 1, 1], '#ffffff').plain(() => { for (let i = 1; i < 4; i++) if (long * 10 > i * 2.6) g.box(x + 24, y + 40.6 + i * 2.4, 22 - i * 4, 0.9, 0.4, i === 1 ? CORAL : '#9fb0d0') })
    }
    g.box(x + 14, y + 51.4, 42, 3, 1.2, SLATE)
    const pile = Math.round((rig.needle * 7 + 5) % 6)
    for (let i = 0; i < pile; i++) g.box(x + 19 + (i % 2) * 0.8, y + 50 - i * 1.3, 30, 1.8, 0.4, i % 2 ? '#ffffff' : '#e8eefa')
    // The flap below: rollers and a green glow behind it
    const open = rig.door
    if (open > 0.05) {
      g.box(x + 16, y + 55, 38, 8, 1, '#26203a')
      for (let i = 0; i < 4; i++) { g.dot(x + 21 + i * 9.4, y + 59, 2.9, i % 2 ? GREY_DARK : '#5fc07a'); g.plain(() => g.line([x + 21 + i * 9.4, y + 59, x + 21 + i * 9.4 + Math.cos(t * 4 * heat + i) * 2, y + 59 + Math.sin(t * 4 * heat + i) * 2], 0.8, INK)) }
      k.shine(x + 34, y + 60, 24, '#8fffa0', open * 0.35)
    }
    g.box(x + 15, y + 54.6 + open * 9, 40, 9 - open * 5, 1.4, g.across(x + 15, x + 55, '#ffffff', '#fff3d6', '#e6cd98')).box(x + 31, y + 57 + open * 7, 8, 1.9, 0.9, SLATE)
    // A meter for the paper that is left
    g.box(x + 5.2, y + 25, 7.4, 3, 0.8, '#0f2a1a').plain(() => g.box(x + 5.8, y + 25.7, 6.2 * Math.max(0.05, rig.needle * heat), 1.6, 0.4, jam ? '#ff5a3c' : rig.needle < 0.3 ? '#ffc021' : '#54e84a'))
    k.glow(x + 36, y + 32, 20 + heat * 26, jam ? '#ff9a80' : '#c4e4ff')
    k.bloom(x + 36, y + 30, 30 * heat, jam ? '#ff6a4a' : '#8fc4ff')
    if (jam) k.say('!', x + 34 + Math.sin(t * 8), y + 4 + Math.sin(t * 5) * 1.5, 11, 1)
  },

  tasks: (rig, minutes, calm) => ({
    gauge: [1.2], note: [0.8 * calm], wipe: [0.8], drink: [0.6 * calm],
    ream: [rig.needle < 0.4 ? 6 : 1.4, () => [['go', 'pile', ''], ['take', 1], ['go', 'slot'], ['load', 1.5], ['pat', 0.8]]],
    copy: [2.2, () => [['go', 'panel', ''], ['lidup', 0.7], ['place', 0.9], ['liddown', 0.5], ['press', 0.7], ['scan', 2.1]]],
    unjam: [rig.jam ? 9 : 0, () => [['go', 'door', ''], ['flap', 0.6], ['tug', 2.8], ['shut', 0.5], ['wipe', 1.7]]],
    kick: [rig.jam ? 6 : 0.4, () => [['go', 'slot', ''], ['kick', 1.5], ['look', 1.3]]],
    toner: [1.2, () => [['go', 'pile', 'toner'], ['rattle', 2], ['go', 'door'], ['flap', 0.6], ['insert', 1.2], ['shut', 0.5], ['dust', 1.1]]],
    sort: [1.6, () => [['go', 'tray', ''], ['gather', 0.9], ['tap', 2.4], ['nod', 1]]],
    chew: [0.6 * calm, () => [['go', 'watch', ''], ['stretch', 2.4]]],
  }),
  acts: {
    take: { pose: ({ f, near, x }) => { const d = Math.sin(f * Math.PI); return { ...near(7, -9 + d * 4, 6, -9.4 + d * 4), lean: x(d * 0.26), squash: d * 0.14, brow: -0.6 } }, run: ({ s, once, tell }) => once(0, 0.5, () => { s.held = 'ream'; tell('take') }) },
    load: { pose: ({ f, near, x }) => { const o = Math.min(1, f * 1.8); return { ...near(7.4 + o * 5, -11 - o * 2, 6.4 + o * 5, -11.6 - o * 2), lean: x(0.05 + o * 0.22), brow: -0.5, mouth: o > 0.4 && o < 1 ? 0.6 : 0 } }, run: ({ s, rig, once, tell }) => once(0, 0.55, () => { s.held = ''; rig.needle = Math.min(1, rig.needle + 0.45); rig.flare = 0.8; tell('load') }) },
    pat: { pose: ({ t, near, x }) => ({ ...near(8 + Math.sin(t * 16) * 0.8, -13 + Math.abs(Math.sin(t * 12)) * 2.4, 0, -8.6), lean: x(0.08), smile: 1, eyes: 0 }) },
    lidup: { pose: ({ f, near, x }) => ({ ...near(8, -18 - f * 7, 3, -17 - f * 7), lean: x(0.06), squash: -f * 0.07, lookY: -1 }), run: ({ rig, f, once, tell }) => { rig.lever = f; once(0, 0, () => tell('flap')) } },
    place: { pose: ({ f, near, x }) => ({ ...near(8 + Math.sin(f * 9) * 0.8, -19.6, 5, -19), lean: x(0.14), squash: -0.05, lookY: -0.7, lookX: x(1), tongue: 1 }), run: ({ s, f }) => { s.held = f < 0.7 ? 'page' : '' } },
    liddown: { pose: ({ f, near, x }) => ({ ...near(8, -25 + f * 8, 3, -24 + f * 8), lean: x(0.06 + f * 0.05), lookY: -0.8 }), run: ({ s, rig, f, once, tell }) => { s.held = ''; rig.lever = 1 - f; once(0, 0.8, () => tell('flap')) } },
    press: { pose: ({ f, near, x }) => ({ ...near(8 + Math.sin(f * Math.PI) * 3.4, -15.4, 0, -8.4), lean: x(0.12), brow: 0.6, lookX: x(1), smile: 0.3 }), run: ({ rig, once, tell }) => once(0, 0.5, () => { rig.scan = 1; rig.flare = 1; rig.needle = Math.max(0, rig.needle - 0.14); tell('scan') }) },
    scan: { pose: ({ t, near, x }) => ({ ...near(3, -14, -1, -9), lookX: x(1.4) * Math.sin(t * 2.6), lookY: -0.6, tilt: Math.sin(t * 5) * 0.06, squash: Math.sin(t * 10) * 0.02, smile: 0.7 }) },
    flap: { pose: ({ f, near, x }) => ({ ...near(7, -9 + f * 4, 3, -9 + f * 3.4), lean: x(f * 0.24), squash: f * 0.13, lookY: 1 }), run: ({ rig, f, once, tell }) => { rig.door = f; once(0, 0.2, () => tell('flap')) } },
    shut: { pose: ({ f, near, x }) => ({ ...near(7, -5 - f * 4, 3, -5.6 - f * 3.4), lean: x((1 - f) * 0.24), squash: (1 - f) * 0.13 }), run: ({ rig, f, once, tell }) => { rig.door = 1 - f; once(0, 0.7, () => tell('flap')) } },
    // Pulls, slips, pulls again, and out it comes
    tug: {
      pose: ({ f, t, near, x }) => { const p = f < 0.82 ? 0.5 + 0.5 * Math.sin(t * 8) : 0; const free = f >= 0.82 ? 1 : 0; return { ...near(8.4 - p * 2.4 - free * 5, -8.4 - free * 14, 6.6 - p * 2.4 - free * 5, -7.8 - free * 13), lean: x(-0.05 - p * 0.22 - free * 0.1), squash: p * 0.1 - free * 0.1, brow: free ? 1 : -1, eyes: p > 0.8 ? 0 : 1, mouth: free ? 0.9 : p * 0.6, smile: free ? 1 : -0.4, stride: p * 1.4 } },
      run: ({ s, rig, f, once, tell }) => { s.held = f > 0.82 ? 'crumple' : 'pull'; once(Math.floor(f * 4), 0, () => f < 0.8 && tell('tug')); if (f > 0.82 && rig.jam) { rig.jam = 0; rig.flare = 1; tell('free') } if (f >= 0.99) s.held = '' },
    },
    kick: {
      pose: ({ f, x }) => { const back = f < 0.45 ? f / 0.45 : 0; const hit = f >= 0.45 && f < 0.7 ? 1 : 0; return { lx: x(-5) - back * 2, ly: -13 - back * 4, rx: x(5), ry: -13 - back * 2, lean: x(-back * 0.2 - hit * 0.16), kick: x(hit ? 1 : -back * 0.8), squash: back * 0.08, brow: -1, smile: -0.7, mouth: hit * 0.9 } },
      run: ({ rig, once, tell }) => once(0, 0.47, () => { rig.fright = 1; rig.flare = 1; if (rig.jam && Math.random() < 0.7) rig.jam = 0; tell('kick') }),
    },
    rattle: { pose: ({ t, near, x }) => { const v = Math.sin(t * 22) * 2.4; return { ...near(6, -14 + v, 3, -13 + v), lean: x(0.02), tilt: Math.sin(t * 22) * 0.05, squash: Math.sin(t * 22) * 0.04, eyes: 0, smile: 0.8 } }, run: ({ t, once, tell }) => once(Math.floor(t / 0.55), 0, () => tell('rattle')) },
    insert: { pose: ({ f, near, x }) => ({ ...near(8 + f * 3, -8 + f * 2, 5 + f * 3, -7.6 + f * 2), lean: x(0.16 + f * 0.1), squash: 0.12, lookY: 1, brow: -0.5 }), run: ({ s, rig, once, tell }) => once(0, 0.6, () => { s.held = ''; rig.flare = 1; tell('toner') }) },
    gather: { pose: ({ f, near, x }) => ({ ...near(8, -13 + Math.sin(f * Math.PI) * 3, 6, -12.4 + Math.sin(f * Math.PI) * 3), lean: x(0.18) }), run: ({ s, rig, once, tell }) => once(0, 0.6, () => { s.held = 'stack'; rig.needle = Math.max(0, rig.needle - 0.06); tell('take') }) },
    // Knocks the pile even on both sides
    tap: { pose: ({ t, near }) => { const v = Math.abs(Math.sin(t * 7)); return { turn: 0.15, lx: -4, ly: -10 - v * 3, rx: 4, ry: -10 - v * 3, lookY: 0.9, tilt: Math.sin(t * 3.5) * 0.08, squash: (1 - v) * 0.05, smile: 0.5, ...(near ? {} : {}) } }, run: ({ s, f, t, once, tell }) => { once(Math.floor(t / 0.45), 0, () => tell('tap')); if (f > 0.96) s.held = '' } },
    stretch: { pose: ({ f, t }) => { const y = Math.sin(Math.min(1, f * 1.15) * Math.PI); return { turn: 0.1, lx: -5.6 - y * 3, ly: -7 - y * 18, rx: 5.6 + y * 3, ry: -7 - y * 18, eyes: y > 0.4 ? 0 : 1, mouth: y, squash: -y * 0.09, tilt: Math.sin(t * 2) * 0.06 } } },
  },
  tools: {
    ream: ({ g, dir, front }) => { const x = dir * 7 - 7; g.box(x, front[1] - 8.4, 14, 9.6, 0.8, '#ffffff').box(x, front[1] - 6, 14, 5, 0, BLUE).plain(() => g.box(x + 4, front[1] - 4.6, 6, 2, 0.8, '#ffffff')) },
    stack: ({ g, dir, p }) => { const x = (p.lx + p.rx) / 2 - 5 + (Math.abs(p.turn) > 0.5 ? dir * 2 : 0); const y = Math.min(p.ly, p.ry) + p.bob; for (let i = 0; i < 4; i++) g.box(x + (i % 2) * 0.8, y - 5 + i * 1.3, 10, 2.2, 0.3, i % 2 ? '#e8eefa' : '#ffffff'); g.box(x, y - 8, 10, 4.4, 0.4, '#ffffff').plain(() => g.box(x + 1.6, y - 6.8, 5, 0.9, 0.4, CORAL)) },
    page: ({ g, front }) => g.box(front[0] - 4, front[1] - 3.4, 9, 5, 0.4, '#ffffff'),
    toner: ({ g, front, rear }) => { const a = Math.atan2(front[1] - rear[1], front[0] - rear[0]); g.ctx.save(); g.ctx.translate((front[0] + rear[0]) / 2, (front[1] + rear[1]) / 2); g.ctx.rotate(a); g.box(-6.4, -2.4, 12.8, 4.8, 2, SLATE).box(-3, -2.4, 6, 4.8, 0, '#ff62a8'); g.ctx.restore() },
    pull: ({ g, dir, front }) => g.shape((c) => { c.moveTo(front[0], front[1] - 1.6); c.lineTo(front[0] + dir * 5, front[1] + 0.4); c.lineTo(front[0] + dir * 10, front[1] - 1); c.lineTo(front[0] + dir * 9, front[1] + 3.4); c.lineTo(front[0], front[1] + 2) }, '#ffffff'),
    crumple: ({ g, front, t }) => { const [x, y] = front; g.shape((c) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + t; const r = i % 2 ? 3.6 : 5.2; c.lineTo(x + Math.cos(a) * r, y - 3 + Math.sin(a) * r) } }, '#ffffff') },
  },
  answers: {
    take: () => 'paper',
    load: ({ k, M }) => { for (let i = 0; i < 3; i++) k.crumb(M.x - 2, M.y + 40, '#ffffff'); return 'paper' },
    flap: () => 'clack',
    scan: () => 'scan',
    tug: () => 'tug',
    free: ({ k, M, star, x, y }) => { for (let i = 0; i < 8; i++) k.crumb(M.x + 34, M.y + 44, '#ffffff'); star(x + 8, y - 34); return 'pop' },
    kick: ({ k, M, throwOne }) => { for (let i = 0; i < 9; i++) throwOne({ x: M.x + 2, y: M.y + 54, vx: -30 - Math.random() * 30, vy: -20 - Math.random() * 40, c: i % 2 ? '#ffe45e' : '#ffffff' }); for (let i = 0; i < 4; i++) k.crumb(M.x + 30, M.y + 12, '#ffffff'); return 'kick' },
    rattle: () => 'rattle',
    toner: ({ k, M }) => { for (let i = 0; i < 6; i++) k.smoke(M.x + 26 + Math.random() * 16, M.y + 60, '#4a4060', 0.9); return 'puff' },
    tap: () => 'tap',
    good: ({ star, x, y }) => star(x + 9, y - 30),
    sweat: ({ throwOne, x, y }) => { for (const v of [-1, 1]) throwOne({ kind: 'drop', x: x + v * 6, y: y - 28, vx: v * 14, vy: -16, g: 70, life: 0.7, c: '#5cc8ff' }) },
  },
  /** The stand-in: the robot with a tie. */
  helper(g, p, t, robot) {
    robot(g, p)
    g.ctx.save()
    g.ctx.rotate(p.lean)
    g.inked(0.7, () => g.shape((c) => { const x = p.turn * 1.2; c.moveTo(x - 1.2, -13.4); c.lineTo(x + 1.2, -13.4); c.lineTo(x + 1.8, -7.6); c.lineTo(x, -5.8); c.lineTo(x - 1.8, -7.6) }, CORAL))
    g.ctx.restore()
  },
}

/* ───────────────────────── Kitchen ───────────────────────── */

const TOMATO = '#f0452e'
const BASIL = '#3fb04a'
const BUTTER = '#ffd257'
const CHEF = '#ffffff'
const PAN = '#e88a48'

/** A chef's hat, puffed at the top. */
function toque(g, band, tall) {
  const y = -24.6 - tall
  g.box(-5.8, y - 1, 11.6, 5 + tall, 1.2, g.across(-6, 6, '#ffffff', '#f0f3fa', '#cfd8ea'))
  g.shape((c) => {
    c.moveTo(-6, y + 0.6)
    c.bezierCurveTo(-11, y - 0.4, -9.4, y - 7, -4.8, y - 5.6)
    c.bezierCurveTo(-3.4, y - 9.6, 3.4, y - 9.6, 4.8, y - 5.6)
    c.bezierCurveTo(9.4, y - 7, 11, y - 0.4, 6, y + 0.6)
  }, g.across(-9, 9, '#ffffff', '#f0f3fa', '#cfd8ea'))
  g.plain(() => g.line([-2.4, y - 1, -2.4, y + 3], 0.6, '#b9c4da').line([2.4, y - 1, 2.4, y + 3], 0.6, '#b9c4da'))
  g.box(-7, -23.4, 14, 3, 1.3, band)
}

const kitchen = {
  id: 'kitchen',
  name: 'Kitchen',
  night: '#8a78a4',
  lamp: '#ffd08a',
  sign: '#dd3f34',
  plate: ['#fff6e0', '#e2c79a', '#7a1c12'],
  paint: {
    mat: 'rgba(240, 69, 46, 0.2)', dash: '#ffffff', column: ['#ffffff', '#e8d3b0'], board: ['#3a4a44', '#2c3833'], shelf: ['#f0b468', '#b5712e'],
    rug: '#3fb04a', sheet: ['#ffffff', '#e2dcea'], arch: '#7a4a3a', rung: '#ffffff',
  },
  machineName: 'The oven',
  shelfName: 'Dishes served',
  words: {
    arriving: 'Tying the apron', reading: 'Reading the recipe', thinking: 'Dreaming up a dish', writing: 'Chopping', testing: 'Tasting',
    queueing: 'In line for the oven', machine: 'Cooking', delivering: 'To the pass', waiting: 'Letting it simmer',
    stuck: 'Burnt something', finished: 'Kitchen closed', gone: 'Left the kitchen', asleep: 'Dozing',
  },

  outfit(l, boss) {
    const c = l.accent
    const style = l.hat % 3
    return {
      top: CHEF, sleeve: CHEF, legs: boss ? '#33284a' : ['#5a6a94', '#6a5a7a', '#4a7080'][style], shoes: '#33284a', covers: true,
      body: (g, p, w, behind) => {
        const x = p.turn * 1.3
        if (behind) { g.box(-w / 2, -9.4, w, 1.7, 0.5, c).line([-1.2, -8, -3, -4], 1.3, c).line([1.2, -8, 3, -4], 1.3, c); return }
        if (boss) g.plain(() => { for (const s of [-1, 1]) for (const y of [-11.6, -9.2, -6.8]) g.dot(x + s * 2, y, 0.8, '#b9831a').dot(x + s * 2 - 0.2, y - 0.2, 0.55, '#ffe08a') })
        else {
          // An apron in the worker's colour with a pocket
          g.box(-w / 2 + 0.2, -8.8, w - 0.4, 6.6, [0.8, 0.8, 2.6, 2.6], c).box(x - 3.2, -12.4, 6.4, 4.6, [1.2, 1.2, 0, 0], c)
          g.plain(() => g.box(x - 2, -6.9, 4, 2.8, 0.8, shade(c, 0.35)))
        }
        // The neckerchief
        g.shape((q) => { q.moveTo(x - 3.8, -15.2); q.quadraticCurveTo(x, -13.4, x + 3.8, -15.2); q.lineTo(x + 0.6, -11.4); q.lineTo(x - 0.6, -11.4) }, boss ? c : shade(c, 0.45))
      },
      hat: (g, p, behind) => {
        if (boss) return toque(g, c, 0.4)
        if (style !== 2) return toque(g, c, 0)
        // A spotted scarf tied at the back
        const s = p.turn > 0 ? -1 : 1
        if (!behind) g.oval(s * 7.4, -20.4, 1.6, 3, c, s * -0.5)
        dome(g, c, -28)
        g.plain(() => { for (const [x, y] of [[-3.6, -24.8], [0.4, -26.2], [4, -24.6]]) g.dot(x, y, 0.95, '#ffffff') })
        g.box(-7.2, -23.4, 14.4, 2.8, 1.3, shade(c, 0.35))
        if (behind) g.oval(-1.8, -19.4, 1.5, 3, c, 0.4).oval(1.8, -19.4, 1.5, 3, c, -0.4)
      },
    }
  },

  // Windows with a striped awning and herbs
  pane: (c, x, y, w, h, grow) => c.roundRect(x, y - 1, w, h + 1, [4 + grow, 4 + grow, 1, 1]),
  curtain(g, x, y, w, h) {
    const n = 5
    const s = (w + 7) / n
    g.inked(0.8, () => { for (let i = 0; i < n; i++) g.shape((c) => { const a = x - 3.5 + i * s; c.moveTo(a, y - 5); c.lineTo(a + s, y - 5); c.lineTo(a + s, y + 2.6); c.arc(a + s / 2, y + 2.6, s / 2, 0, Math.PI) }, i % 2 ? '#ffffff' : TOMATO) })
    g.box(x - 3.5, y - 4.6, w + 7, 1.2, 0, 'rgba(255, 255, 255, 0.45)')
    g.inked(0.7, () => {
      for (const i of [5, w - 6]) {
        for (const a of [-0.8, 0, 0.8]) leaf(g, x + i, y + h - 3, a, 6.4, 2.1, i < 9 ? BASIL : '#74cc5a')
        g.box(x + i - 3, y + h - 3.6, 6, 5, [0.5, 0.5, 1.6, 1.6], PAN)
      }
    })
  },
  frame: '#ffffff',
  outside: { hill: '#66c05a', far: '#b4e08c', roof: '#ee8a68' },
  room: { back: ['#fff3cc', '#ffcf82'], floor: '#d88a48', rail: BASIL },

  wall(g, x, y, w, h) {
    // Glazed tiles with a row of green ones; pots hang from a rail
    g.box(x, y, w, h, 0, '#d9c49a')
    const s = 9
    for (let j = 0, r = 0; j < h; j += s, r++)
      for (let i = 0; i < w; i += s) {
        const tw = Math.min(s, w - i) - 0.7
        const th = Math.min(s, h - j) - 0.7
        if (tw < 1 || th < 1) continue
        const green = r === 5
        g.box(x + i + 0.35, y + j + 0.35, tw, th, 1, green ? '#58c06a' : '#fff4d2').box(x + i + 1, y + j + 1, Math.max(0, tw - 1.6), 1.2, 0.6, green ? '#b0f0b0' : '#ffffff').box(x + i + 1, y + j + th - 0.7, Math.max(0, tw - 1.4), 0.7, 0.3, green ? '#2f8f44' : '#ecd9a8')
      }
    g.box(x, y, w, 5, 0, '#8a2016').box(x, y, w, 4.2, 0, TOMATO).box(x, y + 0.5, w, 1, 0, '#ff9a84')
    g.box(x, y + h - 2.4, w, 2.4, 0, '#7a4418').box(x, y + h - 2.2, w, 0.9, 0, '#e6a458')
  },
  floor(g, x, y, w, h) {
    // A chequered floor laid cornerwise
    const tw = 26
    const th = 12.4
    g.box(x, y, w, h, 0, '#d98a62')
    g.inside((c) => c.rect(x, y, w, h), () => {
      for (let j = -1; j * th * 0.5 < h + th; j++)
        for (let i = -1; i * tw < w + tw; i++) {
          const cx = i * tw + Math.floor(x / tw) * tw + (j % 2 ? tw / 2 : 0)
          const cy = y + j * th * 0.5
          const light = Boolean(j % 2)
          g.shape((c) => { c.moveTo(cx, cy - th * 0.485); c.lineTo(cx + tw * 0.485, cy); c.lineTo(cx, cy + th * 0.485); c.lineTo(cx - tw * 0.485, cy) }, light ? '#fff0d0' : '#f2a47c')
          g.line([cx - tw * 0.41, cy - 0.2, cx, cy - th * 0.41], 0.6, light ? '#ffffff' : '#ffc4a2')
        }
      g.box(x, y, w, h, 0, g.fade(y, y + h, 'rgba(255, 255, 255, 0.12)', 'rgba(140, 50, 30, 0.14)'))
    })
    g.box(x, y + 1.2, w, 1.7, 0, '#8a3a22')
  },
  decor: [
    [34, (g) => {
      // Pans on a rail
      g.box(-1, 3, 36, 2.6, 1.2, GREY_DARK)
      for (const [x, c, r, l] of [[5.4, PAN, 5.4, 6], [17, '#8fa3c4', 6.4, 7], [29, PAN, 4.8, 5]]) g.line([x, 5, x, 7 + l], 1.6, SLATE).dot(x, 8 + l + r - 2, r, g.across(x - r, x + r, shade(c, 0.4), c, shade(c, -0.25))).plain(() => g.dot(x, 8 + l + r - 2, r * 0.62, shade(c, -0.18)).oval(x - r * 0.4, 6.4 + l + r - 2, r * 0.26, r * 0.4, 'rgba(255, 255, 255, 0.65)', 0.6))
    }],
    [30, (g) => {
      // Jars on a board
      g.box(-1, 21, 32, 3.6, 1.2, OAK)
      for (const [x, c, h] of [[1, TOMATO, 10], [8.6, BUTTER, 12.4], [16.2, BASIL, 9.4], [23.4, '#9a55ea', 11.4]]) g.box(x, 21 - h, 6.2, h, 1.6, c).plain(() => g.box(x + 1, 21 - h + 3, 1.2, h - 5, 0.6, 'rgba(255, 255, 255, 0.7)')).box(x - 0.4, 21 - h - 1.8, 7, 2.8, 0.9, '#c47d34')
    }],
    [24, (g) => {
      // The menu on a slate
      g.box(0, 2, 24, 25, 1.8, OAK).box(2, 4, 20, 21, 0.8, '#33443e')
      g.plain(() => { g.dot(12, 9.4, 3, BUTTER).dot(12, 9.4, 1.4, '#ff8420'); for (const [y, w] of [[14.6, 13], [17.6, 10], [20.6, 12]]) g.box(12 - w / 2, y, w, 1.1, 0.5, '#e8f6ea') })
    }],
  ],
  bench(g) {
    g.alpha(0.3, () => g.oval(23, 20.4, 25, 2.4, SHADE))
    g.box(1, 6, 44, 14.4, [0, 0, 2.6, 2.6], g.down(6, 20, '#ff8a6e', TOMATO, '#c22f1c'))
    g.plain(() => g.box(1.6, 7, 42.8, 1.6, 0, 'rgba(90, 20, 20, 0.4)').box(2.4, 9.4, 41.2, 0.9, 0.4, 'rgba(255, 255, 255, 0.5)'))
    // A steel top
    g.box(-1.2, 3.6, 48.4, 4.4, [0, 0, 2.2, 2.2], '#8fa3c4').box(-1.2, -1.4, 48.4, 7, [2.6, 2.6, 1, 1], g.down(-1, 6, '#ffffff', '#dfe8f6', '#bccae0'))
    g.gloss(1, -0.7, 44, 1.7, 0.8, 0.9)
    g.plain(() => { for (const x of [8, 20, 31]) g.line([x, 4.8, x + 4, 0.4], 0.7, 'rgba(255, 255, 255, 0.85)') })
  },
  props(g) {
    // Tomatoes, and a pot with a lid
    for (const [x, y, r] of [[4, -1.4, 3.3], [10, 0.4, 2.9]]) g.dot(x, y, r, g.round(x - 1, y - 1, r * 1.9, '#ff8a6e', TOMATO, '#c22f1c')).plain(() => g.dot(x - r * 0.35, y - r * 0.4, r * 0.26, '#ffffff').line([x - 1.6, y - r + 0.3, x + 1.6, y - r + 0.3], 1.1, BASIL).line([x, y - r + 0.4, x + 0.6, y - r - 1.2], 0.9, BASIL))
    g.box(31.6, -5, 3.4, 2, 0.8, SLATE).box(44, -5, 3.4, 2, 0.8, SLATE).box(33.6, -6.4, 11.6, 9, [0.8, 0.8, 2.6, 2.6], g.across(34, 45, '#ffffff', '#a9bdd8', '#7389a8')).box(32.8, -8.2, 13.2, 2.8, 1.3, '#dfe8f6').dot(39.4, -9.4, 1.4, TOMATO)
  },
  lampSpot: [8, -14],
  things: [
    (g) => {
      // Flour and a crate of vegetables
      g.alpha(0.28, () => g.oval(23, 32.4, 23, 2.2, SHADE))
      g.box(0.6, 10, 17, 22.4, [3, 3, 4, 4], g.across(1, 18, '#fffaf0', '#f2dfb8', '#d9bd88')).box(2.8, 7.4, 12.6, 4.4, 2, '#fffaf0').box(4, 17.6, 10.4, 8, 1.6, TOMATO).plain(() => g.box(5.8, 20.6, 6.8, 2, 0.9, '#ffffff'))
      for (const [x, c, r] of [[23, BASIL, 4], [29.4, '#ff8420', 3.4], [35, TOMATO, 3.8], [41, '#74cc5a', 4]]) g.dot(x, 17.4, r, g.round(x - 1, 16, r * 2, shade(c, 0.4), c, shade(c, -0.2)))
      for (const x of [28.6, 30.4]) leaf(g, x, 14.6, (x - 29.4) * 0.5, 5, 1.6, BASIL)
      g.box(19, 18.4, 27, 14, 1.4, OAK)
      g.plain(() => { for (const y of [22.6, 27.4]) g.box(19.6, y, 25.8, 1, 0, OAK_DARK) })
    },
    (g) => {
      // A round-shouldered fridge
      g.alpha(0.28, () => g.oval(23, 32.4, 18, 2.2, SHADE))
      g.box(7, -5, 32, 37, [8, 8, 2.4, 2.4], g.across(7, 39, '#c4fff0', '#5fd6c0', '#36a896')).plain(() => g.box(10, -1.4, 2, 9, 1, 'rgba(255, 255, 255, 0.8)').box(7.6, 9.6, 30.8, 1.2, 0, '#1f7a6c'))
      g.box(33, 2.6, 2.6, 5.4, 1.2, '#ffffff').box(33, 13, 2.6, 8.6, 1.2, '#ffffff')
      g.box(13, 14, 11, 10, 0.6, '#ffffff').plain(() => g.box(14.6, 17, 7.6, 1, 0.4, BLUE).box(14.6, 19.4, 5, 1, 0.4, '#9fb0d0').dot(18.5, 14, 1.5, TOMATO).dot(16, 4, 1.8, BUTTER).dot(22.6, 5.4, 1.6, '#ff62a8'))
    },
    (g) => {
      // A trolley with a cake
      g.alpha(0.28, () => g.oval(23, 32.6, 22, 2, SHADE))
      g.line([4, 30, 4, 9, 0.6, 7], 2, GREY_DARK).line([42, 30, 42, 9], 2, GREY_DARK).box(2, 15, 42, 3.4, 1, GREY).box(2, 25.6, 42, 3.4, 1, GREY).dot(6, 31, 2.1, SLATE).dot(40, 31, 2.1, SLATE)
      g.box(21, 4, 18, 11.4, [2, 2, 1, 1], '#fff0f6').shape((c) => { c.moveTo(21, 9); c.lineTo(21, 5); c.quadraticCurveTo(21, 3.4, 23, 3.4); c.lineTo(37, 3.4); c.quadraticCurveTo(39, 3.4, 39, 5); c.lineTo(39, 9); for (let i = 0; i < 4; i++) c.quadraticCurveTo(39 - i * 4.5 - 2.2, 12.6, 39 - (i + 1) * 4.5, 9) }, '#ff7ab4').dot(30, 1.8, 2.2, TOMATO)
      for (let i = 0; i < 4; i++) g.box(6 + i * 0.3, 13 - i * 2.2, 12.6 - i * 0.6, 2.2, 0.9, i % 2 ? GREY : '#ffffff')
      g.box(7, 19, 13, 6.8, 1.2, PAN).box(24, 18.6, 14, 7.2, 3, '#e8a858').plain(() => { for (const x of [28, 32]) g.line([x, 20, x + 1.6, 22.4], 0.9, '#b5712e') })
    },
    (g) => {
      // A dresser with plates and cups
      g.alpha(0.28, () => g.oval(23, 32.4, 21, 2.2, SHADE)).box(5, -5, 36, 22, 1.8, OAK).box(7.4, -2.6, 31.2, 18, 1, '#8f5520')
      for (const [x, c] of [[13, '#ffffff'], [23, '#bfe6ff'], [33, '#ffffff']]) g.dot(x, 2.4, 4.4, c).plain(() => g.dot(x, 2.4, 2.4, c === '#ffffff' ? '#dfe8f6' : '#ffffff'))
      g.box(6.4, 7.2, 33.2, 2, 0.4, '#ffcf8c')
      for (const [x, c] of [[10, TOMATO], [17.6, BUTTER], [25.2, BLUE], [32.8, BASIL]]) g.box(x, 10.4, 5.2, 5, [0.5, 0.5, 1.8, 1.8], c)
      g.box(3, 16, 40, 16.4, 1.8, g.down(16, 32, '#ffcf8c', OAK, '#d0843a')).box(6, 19.4, 15.6, 10.2, 1, '#ffd9a4').box(24.4, 19.4, 15.6, 10.2, 1, '#ffd9a4').dot(19.4, 24.4, 1.1, '#8f5520').dot(26.6, 24.4, 1.1, '#8f5520')
    },
    (g) => {
      // A lemon tree
      g.alpha(0.28, () => g.oval(23, 32.4, 11, 2.2, SHADE)).line([23, 24, 23, 12], 2.4, OAK_DARK)
      g.shape((c) => { c.moveTo(10, 11); c.bezierCurveTo(5, 3, 14, -5, 21, -3); c.bezierCurveTo(28, -8, 41, -1, 36.6, 8); c.bezierCurveTo(39, 17, 28, 20, 23, 16); c.bezierCurveTo(17, 20, 8, 17, 10, 11) }, g.round(18, 1, 26, '#8ae86a', '#52c04a', '#2f9a3c'))
      for (const [x, y] of [[14, 9], [21, 2], [30, 4], [33, 11], [24, 12]]) g.oval(x, y, 2.7, 2.2, BUTTER, 0.5)
      g.box(15, 21, 16, 11.6, [1.4, 1.4, 4, 4], g.across(15, 31, '#ffb07a', PAN, '#c0642e')).box(14, 20, 18, 3, 1.2, '#ffb07a')
    },
    (g) => {
      // Two barrels of oil with taps
      g.alpha(0.28, () => g.oval(23, 32.4, 22, 2.2, SHADE))
      for (const [x, c] of [[4, '#d88a48'], [24, '#c4763a']]) {
        g.box(x, 8, 18, 24.4, [5, 5, 4, 4], g.across(x, x + 18, shade(c, 0.35), c, shade(c, -0.25)))
        g.plain(() => { for (const i of [5, 9, 13]) g.box(x + i, 10, 0.7, 20, 0, OAK_DARK) })
        for (const y of [12.4, 25.4]) g.box(x - 0.6, y, 19.2, 2.6, 1, GREY_DARK)
        g.box(x + 7, 19, 4, 3, 0.8, AMBER).dot(x + 9, 18, 1.3, TOMATO)
      }
    },
  ],
  sofa(g) {
    // A diner booth
    g.alpha(0.3, () => g.oval(29, 20.6, 31, 2.4, SHADE)).box(2, 15, 54, 6, [0, 0, 1.6, 1.6], '#5a2a22')
    g.box(-1, -4, 60, 17, [6, 6, 2, 2], g.down(-4, 13, '#ff8a6e', TOMATO, '#c22f1c'))
    g.plain(() => { for (let i = 1; i < 6; i++) g.line([-1 + i * 10, -1, -1 + i * 10, 10], 0.9, '#a02414'); for (let i = 0; i < 6; i++) g.dot(4 + i * 10, 3.4, 1.1, BUTTER) })
    g.box(0, 8.4, 58, 9.4, 3, g.down(8, 18, '#ffffff', '#ffe9d8', '#e8c4a8')).box(-2, -5.4, 62, 3.4, 1.6, '#ffffff')
  },
  delivery(g) {
    // The pass
    g.box(-1, -2, 48, 31, [5, 5, 1, 1], '#ffffff').box(2.4, 1.6, 41.2, 25, [2.6, 2.6, 0, 0], '#5a2a34')
    for (const x of [13, 33]) g.line([x, 1.6, x, 6], 1.1, SLATE).shape((c) => { c.moveTo(x - 6, 11.6); c.quadraticCurveTo(x - 5, 5, x, 5); c.quadraticCurveTo(x + 5, 5, x + 6, 11.6) }, BASIL).oval(x, 11.8, 3.6, 1.4, '#fff6b0')
    g.alpha(0.3, () => g.oval(23, 45.4, 24, 2, SHADE)).box(0.6, 30, 44.8, 15.4, [0, 0, 2.4, 2.4], g.down(30, 46, '#7ae07a', BASIL, '#2a8a3a')).box(-2, 26, 50, 5.6, 1.8, g.down(26, 32, '#ffffff', '#c9d6ea'))
    g.oval(11.6, 25.4, 8.4, 2, '#ffffff').shape((c) => { c.moveTo(5.4, 24.4); c.quadraticCurveTo(11.6, 15.4, 17.8, 24.4) }, '#ffb648').plain(() => g.dot(10, 21.4, 1.4, TOMATO).dot(13.6, 21.6, 1.2, BASIL))
    g.box(27.6, 24.2, 13, 2.2, 0.9, '#5a3a24').shape((c) => { c.moveTo(28.8, 24.2); c.bezierCurveTo(28.8, 16, 39.4, 16, 39.4, 24.2) }, g.across(29, 39, '#fff0a0', AMBER, '#d98a10')).dot(34.1, 17.2, 1.5, '#d98a10')
  },
  deliveryFx(k, busy) {
    k.glow(k.x + 13, k.y + 20, 16, '#ffd08a')
    k.glow(k.x + 33, k.y + 20, 16, '#ffd08a')
    if (!busy) return
    const a = Math.sin(k.t * 22) * 1.4
    k.g.inked(0.6, () => { for (const s of [-1, 1]) for (const r of [8, 11]) k.g.curve(k.x + 34 + s * (r + a), k.y + 16, k.x + 34 + s * (r + 1.8 + a), k.y + 20, k.x + 34 + s * (r + a), k.y + 24, 1.3, BUTTER) })
  },
  parcel(g, c) {
    // A dish under a silver lid
    g.oval(6, 8.4, 7.6, 1.6, '#ffffff').shape((q) => { q.moveTo(0, 8); q.bezierCurveTo(0, -1.4, 12, -1.4, 12, 8) }, g.across(0, 12, '#ffffff', '#c3d2e6', '#8fa3c4')).dot(6, 0.2, 1.7, c).plain(() => g.curve(2.4, 6, 2.6, 3.4, 4.6, 2.6, 1, '#ffffff'))
  },
  trophy(g, c) {
    g.oval(5.5, 10.2, 6.2, 1.7, '#ffffff').shape((q) => { q.moveTo(1, 9.4); q.bezierCurveTo(0.6, 1.4, 10.4, 1.4, 10, 9.4) }, g.round(4, 4.6, 8, shade(c, 0.45), c, shade(c, -0.2))).dot(5.5, 2.4, 1.7, TOMATO).plain(() => g.curve(2.8, 7.4, 3, 5, 4.6, 4.4, 0.9, '#ffffff'))
  },
  door(g) {
    g.box(-1, -1, 24, 37, [4, 4, 0, 0], '#ffffff').box(1.6, 1.6, 18.8, 34.4, [2.4, 2.4, 0, 0], g.across(2, 20, '#8af08a', BASIL, '#2a8a3a'))
    g.dot(11, 12, 6, '#ffffff').dot(11, 12, 4.4, '#bfe6ff').plain(() => g.line([9, 13.8, 12.6, 9.6], 1.6, '#ffffff')).box(4, 26.4, 14, 6.4, 1, GREY)
  },
  mug: (g) => g.ring(2.6, 0, 1.3, 1, TOMATO).box(-2.2, -2.4, 4.6, 5, [0.6, 0.6, 1.4, 1.4], TOMATO).plain(() => g.box(-1.6, -2, 3.4, 1, 0.4, '#ffe2b0')),
  prey: true, // the cat runs after this one
  critter(k, dir) {
    // A mouse with a piece of cheese
    const { g, x, y, t } = k
    g.plain(() => g.oval(x, y, 7, 1.4, clear(SHADE, 0.2)))
    g.ctx.save()
    g.ctx.translate(x, y - Math.abs(Math.sin(t * 9)) * 1.3)
    g.ctx.scale(dir, 1)
    g.curve(-4, -2, -10, -1, -11, -5 + Math.sin(t * 6), 1, '#ff9ab4').oval(-0.8, -3.4, 5.2, 3.5, '#b0a8c8').dot(2.2, -7.6, 2.5, '#b0a8c8').oval(4.4, -4.6, 3.5, 2.9, '#b0a8c8').dot(3, -7.4, 2.4, '#ffb8c8')
    g.shape((c) => { c.moveTo(7, -1); c.lineTo(14, -2); c.lineTo(13.4, -7) }, '#ffd23c')
    g.plain(() => g.oval(5.2, -5.4, 0.9, 1.2, INK).dot(5, -5.8, 0.35, '#ffffff').dot(7.8, -4.2, 0.9, '#ff6a8c').dot(12, -3.4, 0.7, '#d99a10'))
    g.ctx.restore()
  },

  poses: {
    writing: (t) => { const burst = t % 3.4 < 2.6; return { lx: -5, ly: -9.8, rx: 3.6 + ((t * 0.9) % 2.4), ry: -11.4 - (burst ? Math.max(0, Math.sin(t * 19)) * 3.2 : 4), lookX: 0.5, lookY: 0.9, smile: 0.5, brow: burst ? -0.2 : 0.6, squash: burst ? Math.sin(t * 19) * 0.015 : 0 } },
    // To the pot, to the mouth, and then the verdict
    testing: (t) => {
      const c = t % 4.2
      if (c < 1.3) return { turn: -0.35, lx: -10.6 + Math.sin(c * 9) * 1.6, ly: -14.6, rx: 5.4, ry: -8.6, lookX: -1.3, lookY: 0.4 }
      if (c < 2.5) { const u = Math.min(1, (c - 1.3) / 0.3); return { turn: -0.1, lx: -10.6 + u * 8, ly: -14.6 - u * 1.6, rx: 5.4, ry: -8.6, eyes: u > 0.8 ? 0 : 1, mouth: c > 1.6 ? 0.5 + Math.sin(t * 12) * 0.3 : 0.9, tilt: -0.05 } }
      return { turn: 0, lx: -5.4, ly: -9, rx: 5.6, ry: -20 - Math.sin((c - 2.5) * 5) * 1.2, eyes: 0, smile: 1, squash: Math.sin((c - 2.5) * 10) * 0.05 }
    },
  },
  work(k) {
    const { g, x, y, t, state, tool } = k
    if (state === 'writing') {
      const cut = (t * 0.9) % 2.4
      g.box(x - 10, y - 9.8 + (1 - tool) * 3, 20, 4, 1.4, g.down(y - 10, y - 6, '#ffcf8c', OAK))
      g.shape((c) => { c.moveTo(x - 9, y - 10.6); c.quadraticCurveTo(x - 2, y - 13.6, x + 2.4 + cut * 0.4, y - 12); c.lineTo(x + 2.4 + cut * 0.4, y - 9.6); c.quadraticCurveTo(x - 4, y - 8.8, x - 9, y - 10.6) }, '#ff8420')
      for (let i = 0; i < 4; i++) g.oval(x + 5.4 + i * 1.5, y - 10 - (i % 2) * 0.7, 1.5, 1.3, i % 2 ? '#ffa94a' : '#ff8420')
      const [hx, hy] = k.hand
      g.box(hx - 1.1, hy - 1, 2.4, 3.6, 0.8, SLATE).shape((c) => { c.moveTo(hx - 1.2, hy + 2); c.lineTo(hx + 1.4, hy + 2); c.lineTo(hx + 1.4, hy + 6); c.quadraticCurveTo(hx - 2, hy + 7.4, hx - 6, hy + 5.4) }, '#e3ecf8')
      if (hy > y - 12.4 && k.every(7)) k.crumb(x + 4, y - 11, Math.random() < 0.7 ? '#ff8420' : BASIL)
    } else if (state === 'testing') {
      const X = x - 15.4
      const Y = y - 6 + (1 - tool) * 6
      g.box(X - 9.6, Y - 6.6, 19.2, 2.6, 1.2, SLATE).box(X - 7.4, Y - 8, 14.8, 9, [1, 1, 3.4, 3.4], g.across(X - 7, X + 7, '#ff8a6e', TOMATO, '#c22f1c')).oval(X, Y - 8, 7.4, 2, '#ffb648')
      g.plain(() => { for (let i = 0; i < 3; i++) { const f = (t * 0.9 + i / 3) % 1; g.alpha(1 - f, () => g.dot(X - 4 + i * 3.8, Y - 8 - f, 0.7 + f * 0.7, '#fff0c0')) } })
      if (k.every(3)) k.smoke(X, Y - 11, '#ffffff', 0.8)
      const c = t % 4.2
      if (c < 2.5) { const [hx, hy] = k.hand0; g.line([hx, hy + 1, hx + (c < 1.3 ? -3 : 1.6), hy + (c < 1.3 ? 6 : -4.6)], 1.3, OAK).oval(hx + (c < 1.3 ? -3 : 2), hy + (c < 1.3 ? 6 : -5.4), 2, 1.4, OAK) }
      else k.say('yum!', x + 14, y - 27 - (c - 2.5) * 4, 6, Math.min(1, (4.2 - c) * 2))
    } else if (state === 'stuck') {
      // The dish has burnt
      g.oval(x + 8, y - 8, 7.4, 1.9, '#ffffff').shape((c) => { c.moveTo(x + 2.6, y - 8.6); c.quadraticCurveTo(x + 8, y - 16.6, x + 13.4, y - 8.6) }, '#4a3a4a').plain(() => g.dot(x + 6.4, y - 11, 0.8, '#ff8420').dot(x + 9.8, y - 10, 0.7, '#ff5a2c'))
      if (k.every(4)) k.smoke(x + 8, y - 15, '#5a5068', 0.7)
    }
  },
  sheet(g, t) {
    // The recipe book
    g.box(-9.4, -5.2, 18.8, 11, 1.4, TOMATO).box(-8.2, -5.8, 8.2, 10, [0.8, 0, 0, 0.8], '#fffaf0').box(0, -5.8, 8.2, 10, [0, 0.8, 0.8, 0], '#fffaf0')
    g.plain(() => { g.dot(-4.1, -2.2, 2.6, BUTTER).dot(-4.1, -2.2, 1.3, TOMATO).box(-6.8, 1.6, 5.4, 1, 0.5, '#d8c49a'); for (let i = 0; i < 4; i++) g.box(1.4, -4 + i * 1.9, 5.6 - (i % 2) * 1.4, 1, 0.5, '#d8c49a') })
    const f = (t * 0.22) % 1
    if (f < 0.16) g.shape((c) => { const s = 7.8 - (f / 0.16) * 15.4; c.moveTo(0, -5.8); c.quadraticCurveTo(s * 0.6, -9, s, -6.2); c.lineTo(s, 3.8); c.quadraticCurveTo(s * 0.6, 1.4, 0, 4.2) }, '#fff0d2')
  },

  spots: { counter: [-26, 6], pan: [-15, 5], pot: [0, 11], hatch: [22, 11], gauge: [20, 11], watch: [-13, 13] },
  faces: { counter: -1 },
  carry: ['log', 'bowl'],
  still: { held: 'peel', load: 1, rig: { pizza: 0 } },
  /** What is in the oven bakes on; left too long it burns. */
  tick(rig, dt, on) {
    if (on && rig.pizza) {
      const before = rig.pizza
      rig.pizza += dt / 13
      if (before < 2 && rig.pizza >= 2) rig.ready = 1
    }
    if (!on) rig.pizza = 0
    rig.swirl = (rig.swirl ?? 0) + dt * (on ? 0.5 : 0)
    rig.toss = Math.max(0, (rig.toss ?? 0) - dt / 0.95)
  },

  machine(g) {
    g.alpha(0.35, () => g.oval(34, 67.8, 46, 3.4, SHADE))
    // The work table against the wall: a board, logs below
    g.box(-44, 47.6, 22, 5, 1.2, g.down(47, 53, '#ffcf8c', OAK, '#c47d34')).box(-43, 52.6, 3, 15, 0.6, OAK_DARK).box(-26, 52.6, 3, 15, 0.6, OAK_DARK)
    for (const [x, y] of [[-36.6, 64], [-31, 64], [-33.8, 59.4]]) g.dot(x, y, 2.9, '#c4763a').plain(() => g.dot(x, y, 1.7, '#ffcf8c').dot(x, y, 0.7, '#c4763a'))
    // Chimney
    g.box(56, -1, 13, 26, 1, g.across(56, 69, '#ffffff', '#f2e2c4', '#cfb58a')).box(53.4, -4, 18.2, 5.4, 1.8, PAN)
    // The dome, whitewashed, with bricks showing
    g.shape((c) => { c.moveTo(18, 53); c.bezierCurveTo(16, 3, 79, 3, 77, 53) }, g.round(38, 22, 52, '#ffffff', '#fff0d2', '#e8cfa0', '#cfae78'))
    g.plain(() => { for (const [x, y] of [[25.4, 40], [27, 36], [60, 20.4], [63.6, 24], [58, 23.6]]) g.box(x, y, 4.6, 2.6, 0.5, '#e8703e').box(x + 0.4, y + 0.3, 3.6, 0.7, 0.3, '#ffa474') })
    // Its foot of bricks
    g.box(15, 52, 63, 15, [1.4, 1.4, 2.4, 2.4], '#a03c24')
    g.plain(() => { for (let r = 0; r < 4; r++) for (let i = r % 2 ? -5 : 0; i < 62; i += 10) { const a = Math.max(0.6, i + 0.5); const b = Math.min(62, i + 9.5); if (b > a) g.box(15.4 + a, 53 + r * 3.4, b - a, 2.8, 0.5, (r + i) % 3 ? '#e8623e' : '#f27c50').box(15.8 + a, 53.2 + r * 3.4, b - a - 0.8, 0.7, 0.3, '#ffa88a') } })
    g.box(13.6, 49.6, 66, 4, 1.4, '#ffcf8c')
    // Bricks round the mouth
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (1 + i / 10)
      g.ctx.save()
      g.ctx.translate(47 + Math.cos(a) * 18, 49 + Math.sin(a) * 20)
      g.ctx.rotate(a + Math.PI / 2)
      g.box(-2.7, -2.8, 5.4, 6, 0.8, i % 2 ? '#f27c50' : '#d9552f')
      g.ctx.restore()
    }
    // The stove at its side
    g.box(-8, 44, 27, 23, 2, g.across(-8, 19, '#8ff0e0', '#3fc0b0', '#279484')).box(-10, 41, 31, 4.6, 1.6, '#4a4468')
    g.box(-4, 51, 19, 11.6, 1.6, '#2c2440')
    g.plain(() => g.box(-2.4, 52.6, 15.8, 8.4, 1, '#ff9a2e').box(-2.4, 52.6, 15.8, 3, 1, '#ffd23c'))
    for (const x of [-4.6, 2, 8.6, 15]) g.dot(x, 48.2, 1.4, '#ffffff')
  },
  machineFx(k, on, heat, rig) {
    const { g, x, y, t } = k
    const hot = heat * (0.7 + rig.needle * 0.35 + rig.flare * 0.45)
    const mouth = (c) => { c.moveTo(x + 32.6, y + 49.8); c.bezierCurveTo(x + 32, y + 25, x + 62, y + 25, x + 61.4, y + 49.8); c.closePath() }
    g.inside(mouth, () => {
      g.box(x + 31, y + 26, 32, 25, 0, g.round(x + 47, y + 52, 30, '#ffb13c', '#e8431f', '#4a1626')).alpha(1 - Math.min(1, hot) * 0.85, () => g.box(x + 31, y + 26, 32, 25, 0, '#33182a'))
      if (hot > 0.05) { fire(g, x + 38, y + 50, 13, 17 * hot, t); fire(g, x + 56.6, y + 50, 12, 14 * hot, t + 2) }
    })
    if (rig.pizza) {
      const b = Math.min(1, rig.pizza - 1)
      const burnt = Math.max(0, Math.min(1, rig.pizza - 2.3))
      const crust = burnt > 0 ? '#5a3a34' : b > 0.6 ? '#e08a34' : '#ffe0a0'
      g.inked(0.7, () => g.oval(x + 47, y + 48.6, 10, 2.6, crust).oval(x + 47, y + 47.8, 8, 1.7, burnt > 0 ? '#3a2a30' : '#ffc83c'))
      g.plain(() => { for (const [i, c] of [[-4.6, TOMATO], [0, BASIL], [4.4, TOMATO]]) g.oval(x + 47 + i, y + 47.6, 1.5, 0.7, c) })
      if (b >= 1 && k.every(burnt > 0 ? 6 : 2)) k.smoke(x + 47, y + 42, burnt > 0 ? '#4a4058' : '#ffffff', 0.8)
      if (b >= 1) k.say(burnt > 0 ? '!!' : 'ding!', x + 47 + Math.sin(t * 9) * 1, y + 20, 7, 0.6 + 0.4 * Math.sin(t * 8))
    }
    if (hot > 0.1) k.shine(x + 40, y + 50, 32 + rig.flare * 14, '#ffae3c', (0.2 + rig.flare * 0.3) * Math.min(1, hot))
    // Flames under pan and pot
    if (heat > 0.1) for (const fx of [-1, 12]) g.plain(() => { for (let i = -1; i < 2; i++) tongue(g, x + fx + i * 3, y + 42, 2.6, 3.4 * heat * (0.8 + 0.2 * Math.sin(t * 9 + i + fx)), 0, i ? '#4db8ff' : '#a8e4ff') })
    // The pan, and what flies out of it
    const lift = rig.pan ?? 0
    g.line([x - 6, y + 38.4 - lift, x - 14, y + 36.6 - lift], 1.9, SLATE).box(x - 8, y + 36.6 - lift, 14, 3.8, [0.8, 0.8, 2.4, 2.4], '#4a5a80')
    const f = 1 - (rig.toss ?? 0)
    const flying = rig.toss > 0
    g.ctx.save()
    g.ctx.translate(x - 1, y + 36 - lift - (flying ? Math.sin(f * Math.PI) * 27 : 0))
    g.ctx.rotate(flying ? f * Math.PI * 3 : 0)
    g.oval(0, 0, 5.6, 1.7, on ? '#ffc65a' : '#7a6a80')
    g.ctx.restore()
    // The pot: what is in it goes round
    g.box(x + 3, y + 30.4, 3, 2.4, 0.8, SLATE).box(x + 18.6, y + 30.4, 3, 2.4, 0.8, SLATE).box(x + 5, y + 28.4, 14.6, 12.2, [1, 1, 3.4, 3.4], g.across(x + 5, x + 20, '#ffffff', '#a9bdd8', '#7389a8')).oval(x + 12.3, y + 28.6, 7.3, 2.2, rig.soup ?? '#ffb02e')
    g.plain(() => {
      for (let i = 0; i < 3; i++) { const a = rig.swirl * 3 + i * 2.1; g.oval(x + 12.3 + Math.cos(a) * 4.4, y + 28.6 + Math.sin(a) * 1.1, 1.2, 0.6, [TOMATO, BASIL, '#fff3c0'][i]) }
      if (heat > 0.3) for (let i = 0; i < 2; i++) { const b = (t * 1.3 + i / 2) % 1; g.alpha(1 - b, () => g.dot(x + 9.6 + i * 5, y + 28.2 - b, 0.7 + b * 0.8, '#fff3c0')) }
    })
    if (on && k.every(1.8)) k.smoke(x + 12, y + 25, '#ffffff', 0.7)
    k.glow(x + 47, y + 46, 16 + heat * 34 + rig.flare * 14, '#ffb35c')
    k.bloom(x + 47, y + 44, 30 * heat + rig.flare * 16, '#ff9a3a')
    if (on && k.every(1.6 + rig.flare * 6)) k.smoke(x + 62.5, y - 6, '#ffffff', 1 + rig.flare * 0.5)
  },

  tasks: (rig, minutes, calm) => ({
    note: [0.5 * calm], wipe: [0.9], drink: [0.5 * calm],
    chop: [2.2, () => [['go', 'counter', 'knife'], ['chop', between(2.4, 4.4)], ['sweep', 0.8], ['go', 'pot'], ['pour', 1.2]]],
    stir: [2, () => [['go', 'pot', 'ladle'], ['stir', between(2.4, 4.2)], ['taste', 1.9], [Math.random() < 0.65 ? 'nod' : 'season', 1.5]]],
    flip: [1.8, () => [['go', 'pan', ''], ['flip', 1.45], ['flip', 1.45], ...(Math.random() < 0.5 ? [['flip', 1.45]] : []), ['nod', 0.9]]],
    bake: [rig.pizza ? 0 : 3.4, () => [['go', 'counter', 'pin'], ['roll', between(1.8, 2.8)], ['lay', 0.7], ['go', 'hatch'], ['slide', 1.2]]],
    serve: [rig.pizza >= 2 ? 12 : 0, () => [['go', 'hatch', 'peel'], ['fetch', 1.3], ['go', 'counter'], ['plate', 1], ['nod', 1]]],
    wood: [rig.needle < 0.45 ? 5 : 0.8, () => [['go', 'counter', ''], ['takelog', 1], ['go', 'hatch'], ['push', 1.3], ['dust', 1]]],
    clean: [1, () => [['go', 'counter', 'cloth'], ['scrub', between(1.8, 2.8)]]],
    peek: [rig.pizza ? 1.6 : 0.3, () => [['go', 'gauge', ''], ['look', 1.8]]],
  }),
  acts: {
    chop: { pose: ({ t, near, x }) => { const c = Math.max(0, Math.sin(t * 20)); return { ...near(7.4 + Math.sin(t * 2) * 1.4, -13 - c * 3.6, 9.4, -13), lean: x(0.13), lookY: 0.8, squash: c * 0.02, brow: -0.3 } }, run: ({ t, once, tell }) => once(Math.floor(t / 0.31), 0, () => tell('chop')) },
    sweep: { pose: ({ f, near, x }) => ({ ...near(8 - f * 2, -13 + f * 3, 6 - f, -12.4 + f * 3), lean: x(0.14) }), run: ({ s, once }) => once(0, 0.4, () => { s.held = 'bowl' }) },
    pour: { pose: ({ f, near, x }) => { const u = Math.sin(Math.min(1, f * 1.2) * Math.PI); return { ...near(8 + u * 2, -13 - u * 7, 6 + u * 2, -13 - u * 6), lean: x(0.08 + u * 0.08), lookY: 0.2, mouth: u * 0.4 } }, run: ({ s, rig, once, tell }) => { once(0, 0.45, () => { rig.soup = ['#ffb02e', '#ff7a4a', '#9adf5a', '#ffd257'][(Math.random() * 4) | 0]; tell('splash') }); once(1, 0.8, () => { s.held = '' }) } },
    stir: { pose: ({ t, near, x }) => ({ ...near(11 + Math.cos(t * 5) * 2, -31 + Math.sin(t * 5) * 0.8, 1, -9), lean: x(0.08 + Math.cos(t * 5) * 0.05), tilt: Math.cos(t * 5) * 0.06, squash: Math.sin(t * 5) * 0.02, lookX: x(1), lookY: -0.3, smile: 0.7 }), run: ({ rig, dt, t, once, tell }) => { rig.swirl += dt * 2.4; once(Math.floor(t / 1.25), 0, () => tell('stir')) } },
    taste: { pose: ({ f, t, near, x }) => { const u = Math.min(1, f * 4); return { ...near(11 - u * 8.4, -29 + u * 13, 1, -9), turn: x(0.95 - u * 0.5), eyes: f > 0.3 ? 0 : 1, mouth: f > 0.25 && f < 0.8 ? 0.5 + Math.sin(t * 13) * 0.3 : 0, smile: f > 0.7 ? 1 : 0.2, tilt: x(-u * 0.08) } }, run: ({ once, tell }) => once(0, 0.3, () => tell('sip')) },
    season: { pose: ({ t, near, x }) => { const v = Math.sin(t * 20); return { ...near(9, -32 + v * 1.6, 0, -9), lean: x(0.06), tilt: v * 0.03, lookY: -0.4, brow: 0.7, smile: 0.8 } }, run: ({ s, t, once, tell }) => { s.held = 'salt'; once(Math.floor(t / 0.32), 0, () => tell('salt')) } },
    flip: {
      pose: ({ f, near, x }) => { const dip = f < 0.3 ? f / 0.3 : 0; const up = f >= 0.3 && f < 0.5 ? 1 : 0; const hold = f >= 0.5; return { ...near(5.6, -15.6 + dip * 3 - up * 6, 2, -10), lean: x(dip * 0.1 - up * 0.08), squash: dip * 0.14 - up * 0.12, lookX: x(1), lookY: up ? -0.8 : hold ? -1.5 + (f - 0.5) * 3 : 0.4, mouth: up || hold ? 0.6 : 0, brow: 0.8, smile: 0.9 } },
      run: ({ rig, f, once, tell }) => { rig.pan = f < 0.3 ? -f * 3 : f < 0.5 ? 6 : Math.max(0, 6 - (f - 0.5) * 24); once(0, 0.34, () => { rig.toss = 1; tell('flip') }); once(1, 0.96, () => tell('land')); if (f > 0.97) rig.pan = 0 },
    },
    roll: { pose: ({ t, near, x }) => { const v = Math.sin(t * 7); return { ...near(8.4 + v * 2.4, -12.6, 6 + v * 2.4, -12.4), lean: x(0.14 + v * 0.1), squash: 0.03 + v * 0.03, lookY: 0.9, brow: -0.4 } }, run: ({ t, once, tell }) => once(Math.floor(t / 0.9), 0, () => tell('roll')) },
    lay: { pose: ({ f, near, x }) => ({ ...near(8, -12 - Math.sin(f * Math.PI) * 6, 1, -10), lean: x(0.1) }), run: ({ s, once }) => once(0, 0.5, () => { s.held = 'peel'; s.load = 1 }) },
    slide: { pose: ({ f, near, x }) => { const o = Math.sin(Math.min(1, f * 1.15) * Math.PI); return { ...near(7 + o * 6, -14 - o * 3, 1 + o * 5, -13 - o * 2), lean: x(o * 0.24), brow: -0.5, tilt: x(-0.05) } }, run: ({ s, rig, once, tell }) => once(0, 0.5, () => { s.load = 0; rig.pizza = 1; rig.flare = 0.6; tell('slide') }) },
    fetch: { pose: ({ f, near, x }) => { const o = Math.sin(Math.min(1, f * 1.1) * Math.PI); return { ...near(7 + o * 6, -14 - o * 3, 1 + o * 5, -13 - o * 2), lean: x(o * 0.24), brow: 0.6, mouth: f > 0.6 ? 0.6 : 0, smile: 1 } }, run: ({ s, rig, once, tell }) => once(0, 0.5, () => { s.load = rig.pizza > 3.3 ? 3 : 2; rig.pizza = 0; tell('slide') }) },
    plate: { pose: ({ f, near, x }) => { const d = Math.sin(f * Math.PI); return { ...near(8, -13 + d * 2, 2, -12 + d), lean: x(d * 0.16), smile: 1 } }, run: ({ s, once, tell }) => once(0, 0.6, () => { s.held = ''; if (s.load < 3) tell('served'); s.load = 0 }) },
    takelog: { pose: ({ f, near, x }) => { const d = Math.sin(f * Math.PI); return { ...near(8, -7 + d * 4, 6, -7.4 + d * 4), lean: x(d * 0.32), squash: d * 0.2, brow: -0.6 } }, run: ({ s, once }) => once(0, 0.5, () => { s.held = 'log' }) },
    scrub: { pose: ({ t, near, x }) => ({ ...near(8 + Math.sin(t * 11) * 3, -12.4, 0, -9), lean: x(0.16 + Math.sin(t * 11) * 0.04), lookY: 0.8, smile: 0.7, tilt: Math.sin(t * 5.5) * 0.05 }), run: ({ t, once, tell }) => once(Math.floor(t / 0.57), 0, () => tell('scrub')) },
  },
  tools: {
    knife: ({ g, front, dir }) => { const [x, y] = front; g.box(x - 1.2, y - 2, 2.4, 3.6, 0.8, SLATE).shape((c) => { c.moveTo(x - 1.2, y + 1); c.lineTo(x + 1.4, y + 1); c.lineTo(x + dir * 1.4, y + 6); c.lineTo(x + dir * 5.4, y + 4.4); c.lineTo(x + dir * 1.4, y + 0.8) }, '#e3ecf8') },
    bowl: ({ g, dir, front, step }) => { const x = dir * 8; const y = front[1]; g.ctx.save(); g.ctx.translate(x, y); if (step === 'pour') g.ctx.rotate(dir * 0.9); g.oval(0, -3.6, 6.6, 2.2, '#ff8420').plain(() => g.dot(-2.4, -4.4, 1.3, BASIL).dot(2, -4.2, 1.3, TOMATO)).shape((c) => { c.moveTo(-6.8, -3.4); c.bezierCurveTo(-6, 4, 6, 4, 6.8, -3.4) }, '#ffffff'); g.ctx.restore() },
    ladle: ({ g, front, dir, step }) => { const [x, y] = front; if (step === 'stir') g.line([x, y - 6, x + dir * 0.6, y + 5], 1.4, GREY_DARK); else g.line([x - dir * 1, y + 5, x + dir * 1.4, y - 5], 1.4, GREY_DARK).oval(x + dir * 2, y - 6, 2.8, 1.9, GREY_DARK).plain(() => g.oval(x + dir * 2, y - 6.6, 1.9, 0.8, '#ffb02e')) },
    salt: ({ g, front }) => { const [x, y] = front; g.ctx.save(); g.ctx.translate(x, y); g.ctx.rotate(2.6); g.box(-1.8, -6, 3.6, 5.4, 0.8, '#ffffff').box(-2, -7.4, 4, 2.2, 1, GREY_DARK); g.ctx.restore() },
    pin: ({ g, front, rear, dir }) => { const x = (front[0] + rear[0]) / 2; const y = front[1] + 1; g.line([x - 6.4, y, x + 6.4, y], 1.6, TOMATO).box(x - 4.6, y - 1.9, 9.2, 3.8, 1.6, '#ffcf8c'); g.oval(dir * 9.6, y + 2.8, 6, 1.3, '#fff0c8') },
    peel: ({ g, along, d, angle, load }) => { const [ax, ay] = along(-d - 3); const [bx, by] = along(8); g.line([ax, ay, bx, by], 1.6, OAK); g.ctx.save(); g.ctx.translate(bx, by); g.ctx.rotate(angle); g.box(-1, -1.4, 13, 2.8, 1.3, '#ffcf8c'); if (load) { const c = load === 3 ? '#4a3438' : load === 2 ? '#e08a34' : '#ffe6b0'; g.oval(6.4, -2.2, 6.4, 1.8, c).plain(() => { g.oval(6.4, -2.9, 5, 1.1, load === 3 ? '#33242c' : '#ffc83c'); for (const i of [3.4, 6.6, 9.4]) g.oval(i, -3.1, 1.1, 0.6, i === 6.6 ? BASIL : TOMATO) }) } g.ctx.restore() },
    log: ({ g, dir, front }) => { const x = dir * 7.4; const y = front[1] - 1.6; g.box(x - 7, y - 2.8, 14, 5.6, 2.8, '#a9652b').dot(x + 5, y, 2.8, '#ffcf8c').plain(() => g.dot(x + 5, y, 1.2, '#c4763a').line([x - 4, y - 1, x + 0.6, y - 1], 0.8, '#7a4418')) },
    cloth: ({ g, front }) => { const [x, y] = front; g.shape((c) => { c.moveTo(x - 4.4, y + 0.6); c.quadraticCurveTo(x, y - 2.4, x + 4.4, y + 0.6); c.lineTo(x + 3.6, y + 3.4); c.quadraticCurveTo(x, y + 2, x - 3.8, y + 3.4) }, '#ffffff').plain(() => g.line([x - 2.4, y + 1.6, x + 2.6, y + 1.6], 0.9, TOMATO)) },
  },
  answers: {
    chop: ({ k, x, y }) => { k.crumb(x - 9, y - 14, Math.random() < 0.6 ? '#ff8420' : BASIL); return 'chop' },
    splash: ({ throwOne, M }) => { for (let i = 0; i < 8; i++) throwOne({ kind: 'drop', x: M.x + 12, y: M.y + 27, vx: (Math.random() - 0.5) * 46, vy: -30 - Math.random() * 24, c: i % 2 ? '#ffb02e' : '#ff7a4a', life: 0.6 }); return 'splash' },
    stir: () => 'stir',
    sip: () => 'sip',
    salt: ({ throwOne, x, y }) => { for (let i = 0; i < 3; i++) throwOne({ kind: 'spark', x: x + 10 + Math.random() * 3, y: y - 28, vx: Math.random() * 8 - 4, vy: 22, g: 40, life: 0.4, c: '#ffffff' }); return 'salt' },
    flip: () => 'whoosh',
    land: ({ k, M }) => { k.smoke(M.x - 1, M.y + 34, '#ffffff', 0.7); return 'sizzle' },
    roll: ({ k, x, y }) => { if (Math.random() < 0.6) k.smoke(x - 10, y - 13, '#fff6e0', 0.5); return 'roll' },
    slide: () => 'slide',
    crate: ({ k, M, throwOne }) => { for (let i = 0; i < 12; i++) throwOne({ x: M.x + 42, y: M.y + 48, vx: -14 - Math.random() * 50 + Math.random() * 30, vy: -22 - Math.random() * 46, g: 130, c: i % 2 ? '#ffe45e' : '#ff9d2e' }); for (let i = 0; i < 3; i++) k.smoke(M.x + 62, M.y - 5, '#d8ccd6', 1.3); return 'whoosh' },
    served: ({ star, x, y }) => { star(x - 10, y - 24); return 'ding' },
    scrub: () => 'scrub',
    good: ({ star, x, y }) => star(x + 9, y - 30),
    sweat: ({ throwOne, x, y }) => { for (const v of [-1, 1]) throwOne({ kind: 'drop', x: x + v * 6, y: y - 28, vx: v * 14, vy: -16, g: 70, life: 0.7, c: '#5cc8ff' }) },
  },
  /** The stand-in: the robot in a chef's hat. */
  helper(g, p, t, robot) {
    robot(g, p)
    g.ctx.save()
    g.ctx.rotate(p.lean)
    g.ctx.translate(0, -14)
    g.ctx.rotate(p.tilt)
    g.ctx.translate(0, 13.4)
    g.inked(0.8, () => toque(g, TOMATO, 0))
    g.ctx.restore()
  },
}

/* ───────────────────────── Spellworks ───────────────────────── */

const MOON = '#ffe06a'
const PLUM = '#7d48c4'
const VELVET = '#c8407e'
const TIMBER = '#9a5a34'
const RUNE = '#6fe8ff'
const TAU = Math.PI * 2

/** A four-pointed twinkle. */
const twinkle = (g, x, y, r, color) => g.plain(() => g.shape((c) => { c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r) }, color))

function wizardHat(g, c, p, band) {
  const lean = 3 - p.turn * 3
  g.oval(p.turn * 1.2, -21.6, 9.6, 2.5, shade(c, -0.12))
  g.shape((q) => {
    q.moveTo(-6.4, -22)
    q.bezierCurveTo(-4.6, -26.4, -3, -28.6, lean * 0.3 - 1.4, -30.8)
    q.quadraticCurveTo(lean, -34, lean + 3.6, -30.6)
    q.quadraticCurveTo(lean + 1, -30.8, lean + 1, -28.6)
    q.bezierCurveTo(4.6, -27, 5.4, -25, 6.4, -22)
    q.quadraticCurveTo(0, -20.4, -6.4, -22)
  }, g.across(-6, 7, shade(c, 0.3), c, shade(c, -0.2)))
  g.shape((q) => { q.moveTo(-6.4, -22); q.quadraticCurveTo(0, -20.2, 6.4, -22); q.lineTo(5.6, -24.8); q.quadraticCurveTo(0, -23.2, -5.6, -24.8) }, band)
  g.plain(() => g.oval(-2.6, -27, 0.8, 1.7, 'rgba(255, 255, 255, 0.6)', 0.4))
}

const spellworks = {
  id: 'spellworks',
  name: 'Spellworks',
  night: '#7a68b4',
  lamp: '#ffc878',
  sign: '#7440b8',
  tall: 2,
  plate: ['#c99cff', '#7d48c4', '#2a1248'],
  paint: {
    mat: 'rgba(125, 72, 196, 0.3)', dash: '#ffe06a', column: ['#c4824e', '#8a4f2a'], board: ['#5a3a8c', '#452a70'], shelf: ['#c4824e', '#8a4f2a'],
    rug: '#ff62a8', sheet: ['#e6d4ff', '#b79ae8'], arch: '#40286c', rung: '#ffd9a0',
  },
  machineName: 'The dragon',
  shelfName: 'Potions brewed',
  words: {
    arriving: 'Stepping through', reading: 'Deep in a tome', thinking: 'Gazing into the ether', writing: 'Casting', testing: 'Asking the crystal ball',
    queueing: 'In line for the dragon', machine: 'With the dragon', delivering: 'To the portal', waiting: 'Letting it brew',
    stuck: 'Cursed', finished: 'Quest complete', gone: 'Vanished', asleep: 'Dozing',
  },

  outfit(l, boss) {
    const c = boss ? '#4a3cae' : l.accent
    const band = boss ? AMBER : shade(l.accent, 0.55)
    const style = l.hat
    return {
      top: c, sleeve: c, legs: '#5a3a6a', shoes: '#4a2a3a', covers: boss || style !== 4,
      body: (g, p, w, behind) => {
        // A robe that swings with the steps
        const swing = Math.sin(p.stride) * (Math.abs(p.turn) > 0.4 ? 1.5 : 0.5)
        const low = p.sit > 0.5 ? -2.4 : -1
        g.shape((q) => {
          q.moveTo(-w / 2, -9.4)
          q.quadraticCurveTo(-w / 2 - 0.6, -5, -w / 2 - 1.8 + swing, low)
          q.quadraticCurveTo(swing, low + 1.3, w / 2 + 1.8 + swing, low)
          q.quadraticCurveTo(w / 2 + 0.6, -5, w / 2, -9.4)
        }, g.across(-w / 2, w / 2, shade(c, 0.22), c, shade(c, -0.18)))
        g.plain(() => g.line([-w / 2 - 1 + swing, low - 0.9, swing, low - 0.1, w / 2 + 1 + swing, low - 0.9], 1.1, band))
        g.box(-w / 2 - 0.2, -9.8, w + 0.4, 2.1, 0.8, '#7a4418')
        if (behind) return
        const x = p.turn * 1.4
        g.box(x - 1.5, -10.4, 3, 3, 0.8, AMBER)
        if (boss) { twinkle(g, -2.6 + swing, -4.8, 1.6, MOON); twinkle(g, 2.8 + swing, -5.4, 1.3, MOON) }
        g.shape((q) => { q.moveTo(x - 3.6, -15.2); q.lineTo(x + 3.6, -15.2); q.lineTo(x, -11.2) }, band)
      },
      hat: (g, p, behind) => {
        if (boss) { wizardHat(g, c, p, AMBER); twinkle(g, 0.4, -27, 2, MOON); twinkle(g, -2.4, -24.4 + 0.2, 1, MOON); return }
        if (style === 2) {
          // A hood
          g.ctx.beginPath()
          g.ctx.arc(0, -20.2, 7, Math.PI * 0.88, Math.PI * 2.12)
          g.trace(2.9, c)
          if (behind) g.dot(0, -20.6, 7.6, c)
          g.shape((q) => { q.moveTo(-5.6, -25.2); q.quadraticCurveTo(1.4, -34, 5.8, -25); q.quadraticCurveTo(0, -27.6, -5.6, -25.2) }, shade(c, 0.2))
        } else if (style === 4) {
          // A wreath of flowers
          for (let i = 0; i < 7; i++) { const a = Math.PI * (1.04 + (i * 0.92) / 6); g.dot(Math.cos(a) * 6.8, -21 + Math.sin(a) * 5, 2, ['#ffffff', l.accent, MOON][i % 3]) }
        } else wizardHat(g, c, p, band)
      },
    }
  },

  // Pointed windows with coloured glass
  pane: (c, x, y, w, h, grow) => {
    const b = y + h
    const m = x + w / 2
    const t = y - 3 - grow * 0.6
    c.moveTo(x, b)
    c.lineTo(x, t + 14)
    c.quadraticCurveTo(x + 0.6, t + 5, m, t)
    c.quadraticCurveTo(x + w - 0.6, t + 5, x + w, t + 14)
    c.lineTo(x + w, b)
    c.closePath()
  },
  curtain(g, x, y, w) {
    g.inside((c) => { c.moveTo(x, y + 11); c.quadraticCurveTo(x + 0.6, y + 2, x + w / 2, y - 3); c.quadraticCurveTo(x + w - 0.6, y + 2, x + w, y + 11); c.closePath() }, () => {
      g.box(x, y - 4, w / 2, 16, 0, 'rgba(255, 98, 168, 0.75)').box(x + w / 2, y - 4, w / 2, 16, 0, 'rgba(80, 190, 255, 0.75)').dot(x + w / 2, y + 6.4, 4.4, MOON)
      g.box(x, y - 3, w / 2, 3, 0, 'rgba(255, 255, 255, 0.25)')
    })
    g.box(x, y + 10.4, w, 1.4, 0, '#4a2440').box(x + w / 2 - 0.7, y - 3, 1.4, 14, 0, '#4a2440')
  },
  frame: '#d89a5c',
  outside: { hill: '#4fae78', far: '#8fb0e8', roof: '#8a6ad0' },
  room: { back: ['#a07af0', '#d79af0'], floor: TIMBER, rail: AMBER },

  wall(g, x, y, w, h) {
    // Purple stones, timber below, ivy from the beam
    g.box(x, y, w, h, 0, '#54379a')
    const rnd = seeded(Math.round(x + y * 3 + 5))
    for (let j = 0, r = 0; j < h - 14; j += 9.4, r++)
      for (let i = r % 2 ? -11 : 0; i < w; i += 22) {
        const a = Math.max(0, i + 0.6)
        const b = Math.min(w, i + 21.4)
        if (b - a < 2) continue
        const c = ['#8a66d8', '#7c58cc', '#9674e2', '#8460d2'][(rnd() * 4) | 0]
        g.box(x + a, y + j + 0.6, b - a, 8.3, 1.8, c).box(x + a + 1, y + j + 1.1, Math.max(0, b - a - 2), 1.2, 0.6, '#bda0f8').box(x + a + 1, y + j + 7.4, Math.max(0, b - a - 2), 1, 0.5, '#5f3fae')
      }
    g.box(x, y, w, 6, 0, '#4a2412').box(x, y, w, 5.2, 0, '#c4824e').box(x, y + 0.5, w, 1.1, 0, '#f0b680').box(x, y + 3.6, w, 1.4, 0, TIMBER)
    g.inked(0.8, () => { for (let i = 26; i < w - 8; i += 70) g.box(x + i, y + 3.6, 7, 8, [0, 0, 2.4, 2.4], '#c4824e') })
    const top = y + h - 16
    g.box(x, top, w, 16, 0, TIMBER)
    for (let i = 0; i < w; i += 11) { const b = Math.min(10.2, w - i); g.box(x + i, top + 2, b, 12, 0.6, i % 22 ? '#b26c40' : '#bd7748').box(x + i, top + 2, 1, 12, 0, '#dc9a68') }
    g.box(x, top - 1.6, w, 3.6, 0, '#4a2412').box(x, top - 1, w, 2.5, 0, '#d89a5c').box(x, top - 0.8, w, 0.8, 0, '#ffd0a0').box(x, y + h - 2, w, 2, 0, '#4a2412')
    g.inked(0.5, () => { for (let i = 5; i < w - 3; i += 7 + rnd() * 13) for (let n = 0, m = 1 + rnd() * 3; n < m; n++) leaf(g, x + i + rnd() * 2, y + 5 + n * 3, 2.6 + rnd() * 1.1, 4.6, 2, rnd() < 0.5 ? '#54cc6a' : '#36a850') })
  },
  floor(g, x, y, w, h) {
    // Broad planks with nails
    g.box(x, y, w, h, 0, '#8a4f2a')
    const rnd = seeded(Math.round(x * 3 + y * 11 + 1))
    for (let j = 0; j < h; j += 9.6) {
      const th = Math.min(8.9, h - j)
      if (th < 1) break
      for (let i = -rnd() * 44; i < w; ) {
        const long = 44 + rnd() * 34
        const a = Math.max(0, i + 0.4)
        const b = Math.min(w, i + long - 0.4)
        if (b - a > 1) {
          const c = ['#d48f58', '#cc854e', '#dc9a64', '#c87e48'][(rnd() * 4) | 0]
          g.box(x + a, y + j + 0.4, b - a, th, 0.7, c).box(x + a + 0.6, y + j + 0.7, Math.max(0, b - a - 1.2), 0.9, 0.4, '#f0b884')
          if (th > 6) g.grain(x + a + 2, y + j + 1.6, Math.max(1, b - a - 4), th - 2.4, '#8a4a20', (rnd() * 90) | 0)
          if (th > 6 && i > 0) g.dot(x + a + 2.2, y + j + 4.6, 0.7, '#6a3818')
        }
        i += long
      }
    }
    g.box(x, y, w, h, 0, g.fade(y, y + h, 'rgba(255, 230, 190, 0.08)', 'rgba(90, 30, 90, 0.16)')).box(x, y + 1.2, w, 1.7, 0, '#5a2e1a')
  },
  decor: [
    [24, (g) => {
      // A banner with a moon
      g.shape((c) => { c.moveTo(1, 2); c.lineTo(23, 2); c.lineTo(23, 27); c.lineTo(12, 22); c.lineTo(1, 27) }, g.across(1, 23, '#ff7ab4', VELVET, '#962a5c')).box(-1.4, 0, 26.8, 3.4, 1.4, AMBER)
      g.dot(12, 12, 5.8, MOON).plain(() => g.dot(14.8, 10.6, 4.8, '#c8407e'))
      twinkle(g, 5.6, 7.4, 2.2, '#ffffff'); twinkle(g, 18.4, 18, 1.8, '#ffffff')
    }],
    [32, (g) => {
      // Potions, books and a skull on two boards
      const flask = (x, y, c, r) => g.dot(x, y - r, r, g.round(x - 1, y - r - 1, r * 2.2, shade(c, 0.6), c, shade(c, -0.2))).box(x - 1.5, y - r * 2 - 3, 3, 4, 0.6, '#d8f4ff').box(x - 1.9, y - r * 2 - 4.4, 3.8, 2.2, 0.8, TIMBER)
      for (const y of [12, 25]) g.box(-1, y, 34, 3.2, 1, '#c4824e')
      flask(5, 12, '#ff62a8', 3.4); flask(13.6, 12, '#2fd0b0', 3.8)
      books(g, 19.6, 12, [[3, 8.4, '#4b5cf0'], [2.8, 7.4, CORAL], [3.2, 9, LEAF], [2.8, 7.8, AMBER]])
      flask(27, 25, '#9a55ea', 3.7); flask(18.6, 25, AMBER, 3.2)
      g.dot(7.4, 19.6, 4.4, '#fff3d6').box(4.8, 21.6, 5.4, 3.6, 1, '#fff3d6').plain(() => g.dot(5.8, 19.8, 1.2, INK).dot(9.2, 19.8, 1.2, INK).box(6.6, 23, 0.6, 2, 0, INK).box(8.2, 23, 0.6, 2, 0, INK))
    }],
    [26, (g) => {
      // A map of the stars
      g.dot(13, 14, 12.4, AMBER).dot(13, 14, 10, '#33308c')
      g.plain(() => g.line([7, 11, 11, 7.6, 15.6, 10.4, 19.6, 16.4, 14, 20], 0.6, '#b9c4ff'))
      for (const [x, y, r] of [[7, 11, 2], [11, 7.6, 1.6], [15.6, 10.4, 2.3], [19.6, 16.4, 1.7], [14, 20, 2], [8.4, 17.4, 1.2]]) twinkle(g, x, y, r, '#fff6c0')
    }],
  ],

  /** Candles float before the walls. */
  ambient(k, L) {
    const { g, t } = k
    for (const [, a] of L.areas) {
      const { room, balcony: b } = a
      ;[[room.x + (room.arch ? 34 : 8), b.x - 8], [b.stair + 18, room.x + room.w - 8]].forEach(([from, to], side) => {
        const n = Math.min(3, Math.floor((to - from) / 26))
        for (let i = 0; i < n; i++) {
          const x = from + ((i + 0.5) * (to - from)) / n
          const y = room.y + 38 + ((i * 7 + side * 5) % 9) + Math.sin(t * 0.8 + i * 2.1 + side) * 1.8
          const f = 1 + Math.sin(t * 9 + i * 3) * 0.14
          g.inked(0.7, () => g.box(x - 1.9, y, 3.8, 7.4, 1, '#fff6e0'))
          tongue(g, x, y + 0.2, 3.4, 5.6 * f, Math.sin(t * 4 + i) * 0.5, '#ff9d2e')
          tongue(g, x, y + 0.2, 1.8, 3 * f, 0, '#fff3a0')
          k.glow(x, y - 2, 22 * f, '#ffc67a')
          k.bloom(x, y - 2, 12, '#ffb95e')
        }
      })
    }
  },
  bench(g) {
    g.alpha(0.3, () => g.oval(23, 20.4, 25, 2.4, SHADE))
    g.shape((c) => { c.moveTo(2, 21); c.quadraticCurveTo(6, 14, 2.6, 6); c.lineTo(43.4, 6); c.quadraticCurveTo(40, 14, 44, 21); c.lineTo(38, 21); c.lineTo(37, 19.4); c.lineTo(9, 19.4); c.lineTo(8, 21) }, g.down(6, 21, '#b26c40', TIMBER, '#7a4424'))
    g.plain(() => g.box(3.4, 7, 39.4, 1.7, 0, 'rgba(50, 15, 20, 0.45)'))
    g.box(-1.2, 3.6, 48.4, 4.4, [0, 0, 2.2, 2.2], '#7a4424').box(-1.2, -1.4, 48.4, 7, [3.4, 3.4, 1, 1], g.down(-1, 6, '#eab07a', '#cc8850'))
    g.grain(0, -0.6, 46, 5.6, '#7a3e18', 6)
    // A runner with gold edges
    g.box(13, -1.4, 20, 9.4, 0, g.down(-1, 8, '#b07af0', PLUM)).plain(() => g.box(14.4, -1, 1.3, 8.6, 0, MOON).box(30.3, -1, 1.3, 8.6, 0, MOON))
    g.gloss(1, -0.8, 44, 1.5, 0.7, 0.6)
  },
  props(g) {
    // A potion and a candlestick
    g.dot(6, -2.6, 4.7, g.round(4.6, -4.4, 9, '#d0fff0', '#2fd0b0', '#1a9a84')).box(4.3, -10.6, 3.4, 5, 0.8, '#d8f4ff').box(3.8, -12.4, 4.4, 2.6, 0.9, TIMBER).plain(() => g.oval(4.2, -4.4, 1, 1.7, '#ffffff', 0.4))
    g.oval(40, 1.6, 4.8, 1.6, AMBER).box(37.8, -6.4, 4.4, 8, 1, '#fff6e0')
  },
  lampSpot: [34, -14],
  things: [
    (g) => {
      // A globe of the sky
      g.alpha(0.28, () => g.oval(23, 32.4, 15, 2.2, SHADE)).box(21, 23, 4, 7, 0.6, TIMBER).box(12, 28.8, 22, 3.8, 1.8, '#c4824e')
      g.dot(23, 11.6, 15.4, AMBER).dot(23, 11.6, 12.4, g.round(18, 6, 23, '#8a9aff', '#4a4ad0', '#2c2a8a'))
      g.plain(() => { g.oval(18.6, 7.6, 4.6, 3, '#9ab0ff', 0.4).oval(27.4, 16, 5, 2.6, '#7a8af0', -0.3); for (const [x, y, r] of [[15, 14, 2], [25, 5, 2.2], [30, 9.6, 1.7], [21, 18.4, 1.9]]) twinkle(g, x, y, r, '#fff6c0') })
    },
    (g) => {
      // Mushrooms in a tub
      g.alpha(0.28, () => g.oval(23, 32.4, 20, 2.2, SHADE))
      for (const [x, y, r, c] of [[13, 11, 8.6, CORAL], [29.6, 5.6, 11, '#9a55ea'], [39, 17, 5.6, '#14b3b0']]) {
        g.box(x - r * 0.26, y, r * 0.52, 24 - y, 0.6, '#fff0d2')
        g.shape((q) => { q.moveTo(x - r, y + 1); q.bezierCurveTo(x - r, y - r * 1.3, x + r, y - r * 1.3, x + r, y + 1); q.quadraticCurveTo(x, y + r * 0.44, x - r, y + 1) }, g.round(x - r * 0.3, y - r * 0.6, r * 1.8, shade(c, 0.45), c, shade(c, -0.2)))
        g.plain(() => g.dot(x - r * 0.42, y - r * 0.26, r * 0.18, '#ffffff').dot(x + r * 0.2, y - r * 0.52, r * 0.2, '#ffffff').dot(x + r * 0.58, y - r * 0.12, r * 0.14, '#ffffff'))
      }
      g.box(5, 22, 36, 10.6, [1.4, 1.4, 4, 4], g.down(22, 32, '#dc9a68', TIMBER, '#7a4424')).box(4.4, 25, 37.2, 2.6, 0.8, AMBER)
    },
    (g) => {
      // A chest full of gold
      g.alpha(0.28, () => g.oval(23, 32.4, 21, 2.2, SHADE))
      g.shape((c) => { c.moveTo(3.4, 11); c.bezierCurveTo(4, -3, 42, -3, 42.6, 11); c.lineTo(41, 14.6); c.lineTo(5, 14.6) }, g.down(0, 14, '#dc9a68', '#b26c40'))
      g.oval(23, 14.6, 16, 4, '#e8a020')
      for (const [x, y] of [[12, 13], [17, 11.2], [23, 10.4], [29, 11.4], [34, 13], [20, 13.6], [27, 14]]) g.dot(x, y, 2.8, '#ffd23c').plain(() => g.dot(x - 0.6, y - 0.7, 0.9, '#fff6c0'))
      g.box(4, 15.4, 38, 17, 2, g.down(15, 32, '#dc9a68', TIMBER, '#7a4424'))
      for (const x of [8.4, 33.6]) g.box(x, 15.4, 4, 17, 0.4, AMBER)
      g.box(19, 14, 8, 8.4, 1.6, AMBER).plain(() => g.dot(23, 17.4, 1.5, INK).box(22.5, 17.4, 1, 3, 0.3, INK))
    },
    (g) => {
      // A sleeping owl on books
      g.alpha(0.28, () => g.oval(23, 32.4, 18, 2.2, SHADE))
      for (const [x, y, w, c] of [[7, 26, 32, VELVET], [10, 19.8, 27, '#14b3b0'], [8.6, 13.6, 27, AMBER]]) g.box(x, y, w, 6.6, 1.2, c).plain(() => g.box(x + 3, y + 1.6, w - 3.6, 3.4, 0.4, '#fff3d6').box(x + 3, y + 3, w - 3.6, 0.6, 0, '#d8c49a'))
      g.oval(22, 5.8, 7.6, 8.6, '#b07a54').oval(22, 8.8, 4.8, 5.6, '#ffe2b8')
      for (const s of [-1, 1]) g.shape((c) => { c.moveTo(22 + s * 2, -1); c.lineTo(22 + s * 7.4, -5); c.lineTo(22 + s * 6.4, 1.4) }, '#8f5a38').dot(22 + s * 3.1, 1.6, 3.4, '#fff3d6').oval(22 + s * 7, 7.4, 2.2, 5.6, '#8f5a38', s * -0.2)
      g.plain(() => { for (const s of [-1, 1]) g.curve(22 + s * 3.1 - 1.7, 1.8, 22 + s * 3.1, 3.6, 22 + s * 3.1 + 1.7, 1.8, 1, INK) }).shape((c) => { c.moveTo(20.6, 3.8); c.lineTo(23.4, 3.8); c.lineTo(22, 6.4) }, AMBER)
    },
    (g) => {
      // A telescope
      g.alpha(0.28, () => g.oval(23, 32.4, 16, 2.2, SHADE)).line([22, 17, 12, 32], 2.4, TIMBER).line([22, 17, 32, 32], 2.4, TIMBER).line([22, 17, 22, 31], 2.4, '#7a4424')
      g.line([11, 20.6, 33, 5], 7.4, '#5a50e0').line([31, 6.4, 37, 2.2], 9.6, AMBER).line([11, 20.6, 7, 23.4], 5, AMBER).dot(22, 14.8, 3, AMBER)
      g.plain(() => { twinkle(g, 19, 14, 2.2, MOON); twinkle(g, 27, 8.4, 1.8, MOON); g.oval(39, 0.8, 1.4, 3.4, '#cfeaff', 0.96) })
    },
    (g) => {
      // A blossoming tree with lights
      g.alpha(0.28, () => g.oval(23, 32.4, 12, 2.2, SHADE)).line([23, 24, 22, 13, 24, 6], 3, TIMBER).line([22.4, 16, 14, 9], 2, TIMBER).line([23, 13, 32, 8], 2, TIMBER)
      g.shape((c) => { c.moveTo(7, 11); c.bezierCurveTo(2, 2, 11, -5, 17, -3); c.bezierCurveTo(24, -11, 36, -5, 36, 0); c.bezierCurveTo(44, 3, 42, 14, 34, 13); c.bezierCurveTo(29, 17, 25, 12, 21, 13); c.bezierCurveTo(16, 17, 9, 15, 7, 11) }, g.round(18, 0, 28, '#ffc4e4', '#ff8cc6', '#e05aa4'))
      g.plain(() => { for (const [x, y] of [[13, 7], [20, 0], [28, 4], [35, 7], [24, 9], [31, -2]]) g.dot(x, y, 2.6, 'rgba(255, 240, 150, 0.5)').dot(x, y, 1.2, '#fff6a0') })
      g.box(14.6, 21, 16.8, 11.6, [1.4, 1.4, 5, 5], g.across(15, 31, '#a89aff', '#6a5ae0', '#4a3cae')).box(13.8, 21, 18.4, 3, 1.2, AMBER)
    },
  ],
  sofa(g) {
    g.alpha(0.3, () => g.oval(29, 20.6, 31, 2.4, SHADE))
    for (const x of [6, 52]) g.dot(x, 19, 2.6, AMBER)
    g.shape((c) => { c.moveTo(0, 13); c.quadraticCurveTo(-2, -1, 8, -2); c.quadraticCurveTo(29, -11, 50, -2); c.quadraticCurveTo(60, -1, 58, 13) }, g.down(-6, 13, '#ff8cc6', VELVET, '#962a5c'))
    g.curve(8, -1.4, 29, -9.8, 50, -1.4, 2, AMBER)
    g.plain(() => { for (const [x, y] of [[13, 3.4], [23.6, 1.4], [34.4, 1.4], [45, 3.4]]) g.dot(x, y, 1.3, MOON) })
    g.box(2, 8, 54, 10, 3.2, g.down(8, 18, '#ffa8d4', '#e05a98')).box(-2.6, 4.4, 8, 14, 3.6, '#e05a98').box(52.6, 4.4, 8, 14, 3.6, '#e05a98')
    g.plain(() => g.box(-1, 6, 4.8, 1.6, 0.8, 'rgba(255, 255, 255, 0.5)').box(54.2, 6, 4.8, 1.6, 0.8, 'rgba(255, 255, 255, 0.5)'))
  },
  delivery(g) {
    // A ring of stones with runes
    g.alpha(0.3, () => g.oval(23, 45, 23, 2.4, SHADE)).box(1.6, 39.4, 42.8, 6.6, 2, '#8a7ac4')
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.26
      g.ctx.save()
      g.ctx.translate(23 + Math.cos(a) * 18.6, 21.4 + Math.sin(a) * 20.4)
      g.ctx.rotate(a + Math.PI / 2)
      g.box(-5.4, -3.6, 10.8, 7.2, 1.8, i % 2 ? '#b4a4ec' : '#9e8cdc')
      if (i % 2) twinkle(g, 0, 0, 2.4, RUNE)
      g.ctx.restore()
    }
    g.oval(23, 21.4, 15, 16.8, '#2c1a5c')
  },
  deliveryFx(k, busy) {
    const { g, t } = k
    const cx = k.x + 23
    const cy = k.y + 21.4
    const speed = busy ? 3.6 : 0.8
    g.inside((c) => c.ellipse(cx, cy, 14.4, 16.2, 0, 0, TAU), () => {
      g.oval(cx, cy, 15, 17, g.round(cx, cy, 18, busy ? '#ffffff' : '#bff4ff', '#5fa8ff', '#6a4ae0', '#2c1a5c'))
      for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 12; i++) { const a = t * speed + (arm * TAU) / 3 + i * 0.3; const r = 2 + i * 1.2; g.alpha(0.9 - i * 0.05, () => g.dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.1, 2 - i * 0.07, arm % 2 ? '#ff9af0' : RUNE)) }
    })
    k.glow(cx, cy, busy ? 44 : 30, '#a9b4ff')
    k.bloom(cx, cy, busy ? 36 : 22, '#8f9bff')
  },
  parcel(g, c) {
    g.box(0.6, 1.2, 10.8, 7.4, 0.6, '#fff3d6').box(-1, 0.2, 3.4, 9.4, 1.6, '#f0d8a4').box(9.6, 0.2, 3.4, 9.4, 1.6, '#f0d8a4').box(4.4, 1.2, 3.2, 7.4, 0, c).dot(6, 5, 2.2, shade(c, -0.1))
  },
  trophy(g, c) {
    g.alpha(0.25, () => g.oval(5.5, 11.2, 5.4, 0.9, SHADE))
    g.dot(5.5, 6.6, 4.7, g.round(4, 5, 9, shade(c, 0.6), c, shade(c, -0.2))).box(3.8, -0.6, 3.4, 4, 0.6, '#d8f4ff').box(3.2, -2.2, 4.6, 2.6, 0.9, TIMBER).plain(() => g.oval(3.6, 5, 0.9, 1.6, '#ffffff', 0.4))
  },
  door(g) {
    g.box(-1, -1, 24, 37, [12, 12, 0, 0], '#9e8cdc').box(2, 2, 18, 34, [9, 9, 0, 0], g.across(2, 20, '#eab07a', '#b26c40', '#7a4424'))
    g.plain(() => g.line([8, 5, 8, 36], 0.8, '#6a3818').line([14, 5, 14, 36], 0.8, '#6a3818'))
    g.box(1.4, 12.6, 19.2, 3.4, 0.6, '#5a5480').box(1.4, 26.6, 19.2, 3.4, 0.6, '#5a5480').dot(16.6, 21, 1.7, AMBER)
    twinkle(g, 11, 7.6, 3.4, MOON)
  },
  mug: (g) => g.dot(0.2, 0.8, 3, g.round(-0.8, 0, 6, '#d0fff0', '#2fd0b0')).box(-1.2, -3.8, 2.8, 2.8, 0.6, '#d8f4ff'),
  critter(k, dir) {
    // A book on its way somewhere
    const { g, x, y, t } = k
    const flap = Math.sin(t * 8) * 4.6
    const h = y - 27 + Math.sin(t * 2) * 3
    g.plain(() => g.oval(x, y, 5, 1.2, clear(SHADE, 0.16)))
    for (const s of [-1, 1]) g.shape((c) => { c.moveTo(x, h); c.quadraticCurveTo(x + s * 5, h - 5 - flap, x + s * 11, h - 3 - flap); c.lineTo(x + s * 11, h + 3 - flap); c.quadraticCurveTo(x + s * 5, h + 1 - flap, x, h + 6) }, s > 0 ? '#fff6e0' : '#ffe6b8')
    g.box(x - 1.4, h - 1, 2.8, 7.6, 1, VELVET)
    if (k.every(5)) k.crumb(x - dir * 6, h + 2, MOON)
  },

  poses: {
    writing: (t) => ({ lx: -6, ly: -10.4, rx: 8 + Math.sin(t * 2.4) * 2.4, ry: -17 + Math.cos(t * 2.4) * 2.4, lookX: 1 + Math.sin(t * 2.4) * 0.6, lookY: -0.4, mouth: Math.max(0, Math.sin(t * 6)) * 0.7, tilt: Math.sin(t * 1.2) * 0.06, brow: 0.5, squash: Math.sin(t * 4.8) * 0.02 }),
    testing: (t) => { const c = t % 5.2; const seen = c > 4; return { turn: -0.3, lx: -10 + Math.sin(t * 2.2) * 2, ly: -16 + Math.cos(t * 2.2) * 1.6, rx: -5.6 - Math.sin(t * 2.2) * 2, ry: -14.6 - Math.cos(t * 2.2) * 1.6, lookX: -1.5, lookY: 0.3, brow: seen ? 1 : -0.2, mouth: seen ? 0.9 : 0, smile: seen ? 1 : 0.1, lean: seen ? 0.06 : -0.05 } },
  },
  work(k) {
    const { g, x, y, t, state, tool, accent } = k
    // The candle on the desk burns
    tongue(g, x + 17, y - 14.2, 3.4, 5.4 + Math.sin(t * 9) * 0.6, Math.sin(t * 4) * 0.4, '#ff9d2e')
    g.plain(() => tongue(g, x + 17, y - 14.2, 1.8, 3, 0, '#fff3a0'))
    k.glow(x + 17, y - 15, 20, '#ffc67a')
    if (state === 'writing') {
      // An open book; a circle of light follows the wand
      g.shape((c) => { c.moveTo(x, y - 8.6); c.quadraticCurveTo(x - 5, y - 12, x - 10, y - 9.8); c.lineTo(x - 10, y - 5.8); c.quadraticCurveTo(x - 5, y - 7.6, x, y - 5); c.quadraticCurveTo(x + 5, y - 7.6, x + 10, y - 5.8); c.lineTo(x + 10, y - 9.8); c.quadraticCurveTo(x + 5, y - 12, x, y - 8.6) }, '#fff6e0')
      const [hx, hy] = k.hand
      const tx = hx + 4
      const ty = hy - 5.6
      g.line([hx, hy, tx, ty], 1.4, TIMBER)
      for (let i = 0; i < 10; i++) { const a = t * 2.4 + i * 0.62; g.alpha((1 - i / 10) * tool, () => twinkle(g, x + 1 + Math.cos(a) * 11, y - 33 + Math.sin(a) * 4, 3 - i * 0.2, i % 3 ? shade(accent, 0.45) : MOON)) }
      g.plain(() => g.dot(tx, ty, 3.2, clear(shade(accent, 0.4), 0.55)).dot(tx, ty, 1.4, '#ffffff'))
      if (k.every(6)) k.crumb(tx, ty, Math.random() < 0.5 ? MOON : accent)
      k.glow(tx, ty, 17, shade(accent, 0.4))
      k.bloom(x, y - 30, 17 * tool, accent)
    } else if (state === 'testing') {
      const X = x - 15
      const Y = y - 14 + (1 - tool) * 6
      const seen = t % 5.2 > 4
      g.box(X - 6, Y + 5, 12, 3.8, 1.4, AMBER).dot(X, Y, 7.6, g.round(X - 2, Y - 2.4, 13, '#ffffff', blend('#ff8ad8', '#7aa8ff', 0.5 + Math.sin(t * 1.7) / 2), '#5a3cc8'))
      g.inside((c) => c.arc(X, Y, 7, 0, TAU), () => {
        for (let i = 0; i < 3; i++) g.alpha(0.5, () => g.oval(X + Math.sin(t * 1.1 + i * 2.1) * 3.6, Y + Math.cos(t * 0.9 + i * 1.7) * 2.8, 3.8, 1.6, i % 2 ? '#ffd9f4' : RUNE, t * 0.5 + i))
        if (seen) star(g, X, Y, 4.6, MOON)
        else twinkle(g, X + Math.sin(t * 1.7) * 2, Y + Math.cos(t * 1.3) * 1.6, 2.6, '#ffffff')
      })
      g.plain(() => g.curve(X - 5, Y - 1.6, X - 4.6, Y - 5, X - 1.2, Y - 6, 1.2, '#ffffff'))
      k.glow(X, Y, 22, '#c6b2ff')
      k.bloom(X, Y, 15 * tool, '#b79cff')
    } else if (state === 'stuck') {
      // The spell turned a cup into a frog
      const hop = Math.max(0, Math.sin(t * 3)) * 3
      g.oval(x + 8, y - 9 - hop, 5.4, 3.6, '#5fd84a').dot(x + 5.6, y - 13 - hop, 2.2, '#5fd84a').dot(x + 10.6, y - 13 - hop, 2.2, '#5fd84a')
      g.plain(() => { for (const i of [5.6, 10.6]) g.dot(x + i, y - 13 - hop, 1.4, '#ffffff').dot(x + i, y - 12.8 - hop, 0.8, INK); g.curve(x + 5.4, y - 8.6 - hop, x + 8, y - 7 - hop, x + 10.8, y - 8.6 - hop, 0.8, '#1f6a18') })
    }
  },
  sheet(g, t) {
    // A tome whose runes glow
    g.box(-9.6, -5.6, 19.2, 11.6, 1.8, '#8a2f6a').box(-8.4, -6.2, 8.4, 10.4, [1, 0, 0, 1], '#fff3d6').box(0, -6.2, 8.4, 10.4, [0, 1, 1, 0], '#fff3d6')
    twinkle(g, -4.2, -2, 3.4, VELVET)
    g.plain(() => { g.box(-6.8, 1.8, 5.2, 1, 0.5, '#d8c08a'); for (let i = 0; i < 4; i++) g.alpha(0.4 + 0.6 * Math.max(0, Math.sin(t * 1.8 - i * 0.9)), () => g.box(1.6, -4.2 + i * 2, 5.4 - (i % 2) * 1.2, 1.1, 0.5, PLUM)) })
    for (let i = 0; i < 2; i++) { const f = (t * 0.4 + i / 2) % 1; g.alpha(Math.sin(f * Math.PI), () => twinkle(g, -4 + i * 8, -7 - f * 8, 2, MOON)) }
  },

  spots: { barrel: [-26, 6], snout: [-12, 9], side: [-16, 7], flank: [44, 13], foot: [26, 13], watch: [-18, 14] },
  faces: { barrel: -1, foot: 1 },
  still: { at: 'side', held: 'wand', load: 0, rig: { breath: 1, brew: 0.9 } },
  /** The brew cools; the dragon's moods pass. */
  tick(rig, dt, on) {
    const down = (key, speed) => { rig[key] = Math.max(0, (rig[key] ?? 0) - dt * speed) }
    down('breath', 0.42)
    down('chomp', 1.1)
    down('giggle', 0.5)
    down('sneeze', 0.7)
    down('shine', 0.25)
    down('puff', 0.8)
    rig.brew = Math.max(0, Math.min(1, (rig.brew ?? 0.5) + (rig.breath > 0 ? dt * 0.4 : -dt * 0.028)))
    // The head comes down when it is petted
    rig.bow = (rig.bow ?? 0) + ((rig.near ? 1 : 0) - (rig.bow ?? 0)) * Math.min(1, dt * 3)
    rig.near = 0
    rig.swirl = (rig.swirl ?? 0) + dt * (on ? 0.6 : 0.1)
  },

  machine(g) {
    g.alpha(0.35, () => g.oval(38, 67.8, 42, 3.4, SHADE))
    // A barrel of fish against the wall
    g.box(-43, 45, 19, 22, [4, 4, 4, 4], g.across(-43, -24, '#eab07a', '#b26c40', '#7a4424'))
    for (const y of [49, 60]) g.box(-43.8, y, 20.6, 2.8, 1, '#7a74a8')
    for (const [x, y, r] of [[-39, 43.6, -0.4], [-33.6, 41.8, 0.1], [-28.4, 43.8, 0.5]]) { g.ctx.save(); g.ctx.translate(x, y); g.ctx.rotate(r - Math.PI / 2); g.oval(0, 0, 5.4, 2.6, '#6fc4f0').shape((c) => { c.moveTo(-4, 0); c.lineTo(-8, -2.8); c.lineTo(-8, 2.8) }, '#3f94d8'); g.plain(() => g.dot(3, -0.6, 0.8, INK)); g.ctx.restore() }
    // Gold to lie on
    g.shape((c) => { c.moveTo(20, 68); c.quadraticCurveTo(26, 57.6, 42, 58.6); c.quadraticCurveTo(70, 55.6, 80, 68) }, g.down(57, 68, '#ffe45e', '#ffc021', '#e8960a'))
    const rnd = seeded(12)
    for (let i = 0; i < 20; i++) { const x = 25 + rnd() * 50; const y = 66.4 - rnd() * (6 - Math.abs(x - 50) * 0.12); g.oval(x, y, 2.5, 1.7, i % 3 ? '#ffd23c' : '#ffec8a') }
    g.box(26, 63, 3.6, 3.6, 0.8, CORAL).box(70, 63.6, 3.4, 3.4, 0.8, '#4b5cf0').dot(63, 65.4, 1.9, '#2fd0b0')
  },

  machineFx(k, on, heat, rig) {
    const { g, x, y, t } = k
    const h = heat * heat * (3 - 2 * heat) // 0 asleep, 1 awake
    const breath = Math.sin(t * (1.3 + h * 1.1))
    const fun = rig.giggle ?? 0
    const shiver = fun > 0 ? Math.sin(t * 34) * fun * 0.9 : 0
    const c = '#3fc27e'
    const dark = '#2a9460'
    const light = '#8af0b0'
    const belly = '#fff0b0'
    const { ctx } = g
    ctx.save()
    ctx.translate(x + shiver, y)

    // Tail, with a tip that beats when it is happy
    const wag = Math.sin(t * (1 + h * 1.2 + rig.shine * 6)) * (1 + h * 2 + rig.shine * 3)
    g.curve(60, 58, 80, 62, 76, 46 + wag, 8, c).curve(76, 48 + wag, 74, 40 + wag, 69, 38 + wag, 4.4, c)
    g.shape((q) => { q.moveTo(72, 41 + wag); q.lineTo(62, 39 + wag); q.lineTo(67, 30 + wag) }, AMBER)
    // Wing
    const flap = Math.sin(t * 2.4) * h * 2 + fun * Math.sin(t * 22) * 3
    const tip = [mix(70, 72, h), mix(29, 0, h) + flap]
    const mid = [mix(75, 80, h), mix(41, 20, h) + flap * 0.6]
    g.shape((q) => { q.moveTo(47, 40); q.quadraticCurveTo(mix(56, 50, h), mix(25, 8, h), tip[0], tip[1]); q.quadraticCurveTo(mix(69, 70, h), mix(35, 14, h), mid[0], mid[1]); q.quadraticCurveTo(69, mix(43, 26, h), 71, mix(50, 38, h)); q.quadraticCurveTo(60, 43, 56, 50) }, g.across(48, 80, '#ff9ad0', '#f0609c', '#c03a78'))
    g.line([49, 40, tip[0], tip[1]], 2.2, c).line([52, 42, mid[0], mid[1]], 1.8, c)
    // Body
    const b = breath * 0.8
    for (const [sx, sy, r] of [[50, 31.6, 3.2], [57.4, 32.4, 3.4], [64.4, 36.4, 3.1], [69.4, 42, 2.6]]) g.shape((q) => { q.moveTo(sx - r, sy + 3 - b); q.lineTo(sx + r * 0.7, sy - r * 1.8 - b); q.lineTo(sx + r + 0.6, sy + 3.4 - b) }, AMBER)
    g.oval(52, 50 - b * 0.5, 20, 16 + b, g.round(45, 41, 34, light, c, dark))
    // Brushed scales shine
    g.plain(() => {
      for (const [sx, sy] of [[46, 40], [54, 38.6], [61.6, 42], [50, 46.4], [58, 47], [65.6, 49]]) g.curve(sx - 2.2, sy - b, sx, sy + 2 - b, sx + 2.2, sy - b, 0.9, dark)
      if (rig.shine > 0) for (let i = 0; i < 4; i++) { const f = (t * 1.6 + i / 4) % 1; g.alpha(Math.sin(f * Math.PI) * Math.min(1, rig.shine * 2), () => twinkle(g, 44 + ((i * 17) % 26), 38 + ((i * 11) % 16), 3.4, '#ffffff')) }
    })
    // Hind leg: it drums when it is tickled or brushed
    const drum = Math.max(0, Math.sin(t * 16)) * Math.min(1, fun + rig.shine) * 3
    g.oval(60, 57, 12, 10, g.round(56, 51, 19, light, c, dark)).oval(56, 65 - drum, 9, 3.6, c)
    g.plain(() => { for (const i of [0, 1, 2]) g.oval(49 + i * 2.8, 66 - drum, 1.3, 1, belly) })

    // Neck and head
    const bow = (rig.bow ?? 0) * h
    const chomp = Math.sin(Math.min(1, (1 - (rig.chomp ?? 0)) * 1.4) * Math.PI) * (rig.chomp > 0 ? 1 : 0)
    const blow = Math.min(1, (rig.breath ?? 0) * 3)
    const ahead = Math.max(-1, Math.min(1, ((rig.who ?? -10) - 20) / 40))
    const head = [mix(24, 29 + ahead * 2, h) - bow * 8 - chomp * 9 - blow * 2, mix(57, 19, h) + breath * mix(0.5, 1.1, h) + bow * 19 + chomp * 10 + blow * 4]
    const from = [43, 47]
    const over = [mix(33, 48, h), mix(60, 20, h) + bow * 10]
    const at = (f) => [(1 - f) ** 2 * from[0] + 2 * (1 - f) * f * over[0] + f * f * head[0], (1 - f) ** 2 * from[1] + 2 * (1 - f) * f * over[1] + f * f * head[1]]
    // The neck as one shape: first the dark line, then the green, then the belly's stripe
    const chain = (grow, color, sx = 0, sy = 0, thin = 1) => g.plain(() => { for (let i = 0; i <= 22; i++) { const [nx, ny] = at(i / 22); g.dot(nx + sx, ny + sy, mix(10.4, 6.4, i / 22) * thin + grow, color) } })
    chain(0.9, lineOf(c))
    chain(0, c)
    g.plain(() => { for (let i = 1; i <= 10; i++) { const [nx, ny] = at(i / 12); g.oval(nx - mix(2, 4, h), ny + mix(4, 1.4, h), mix(5.4, 3, i / 10), mix(2.6, 1.9, h), belly, mix(0.2, -0.5, h)) } })
    g.oval(40, 62.6, 8, 4.6, c).oval(35.6, 65, 6.4, 3.2, light)
    g.plain(() => { for (const i of [0, 1, 2]) g.oval(31.6 + i * 2.8, 66.2, 1.3, 1, belly) })

    ctx.save()
    ctx.translate(head[0], head[1])
    ctx.rotate(mix(0.06, -0.16, h) + breath * 0.02 + bow * 0.12 - blow * 0.12 + (rig.sneeze > 0.6 ? 0.35 : 0) + fun * Math.sin(t * 18) * 0.07)
    // Horns, ear, spikes
    for (const [hx, l] of [[2.4, 0], [6.4, 1.6]]) g.curve(hx, -5, hx + 5, -9 - l, hx + mix(9.6, 7.4, h), mix(-10, -16, h) - l, 3, '#fff0cf')
    g.shape((q) => { q.moveTo(6.4, -2); q.lineTo(16, -5.4 - breath * 0.4 - fun * 2); q.lineTo(14, 1); q.lineTo(16, 5.4); q.lineTo(5.6, 5) }, '#ff8cc6')
    // Jaw: open for fire, food and laughing
    const open = Math.max(blow, chomp * 0.9, fun * (0.5 + 0.5 * Math.sin(t * 14)), rig.sneeze > 0 ? 0.8 : 0)
    g.oval(-7, 5 + open * 4.4, 7.4, 3.5, c)
    if (open > 0.15) g.plain(() => g.oval(-7.4, 4 + open * 2.6, 6, 1.6 + open * 1.8, '#8a1f3a').oval(-6, 5 + open * 3.6, 3.4, 1.2, '#ff7a94'))
    g.oval(0, 0, 10.6, 9, g.round(-3, -4, 17, light, c, dark)).oval(-9.4, 2.2, 8.8, 5.4, g.round(-11, 0, 13, light, c))
    if (open > 0.15) g.inked(0.5, () => { for (const i of [-14.6, -10.6]) g.shape((q) => { q.moveTo(i, 5.6); q.lineTo(i + 2.6, 6); q.lineTo(i + 1.3, 8.8) }, '#ffffff') })
    g.plain(() => {
      g.oval(-14.4, 0.4, 1.2, 0.9, dark).oval(-11.4, -0.8, 1.2, 0.9, dark)
      g.oval(-0.4, 5, 2.8, 1.7, 'rgba(255, 110, 130, 0.6)')
      if (open < 0.15) g.curve(-15.4, 5, -9, 7.6 + h * 0.6, -3, 4.8, 1, dark)
    })
    // Eyes: large, and they follow whoever works
    const laugh = fun > 0.15 || chomp > 0.3 || rig.shine > 0.6 || bow > 0.75
    if (h > 0.45 && !laugh && !(rig.sneeze > 0.5)) {
      const shut = t % 4.3 < 0.14 ? 0.12 : 1
      for (const [ex, r] of [[2.2, 4], [-5.4, 3.4]]) {
        g.oval(ex, -4.6, r * 0.88, r * 1.16 * shut, '#ffffff')
        if (shut > 0.5) g.plain(() => g.oval(ex - 0.8 + ahead * 1.2, -3.9 + (blow ? 0.6 : 0), r * 0.52, r * 0.72, INK).dot(ex - 1.5 + ahead * 1.2, -5.4, r * 0.24, '#ffffff').dot(ex + 0.1 + ahead * 1.2, -2.8, r * 0.12, '#ffffff'))
      }
      if (blow) g.line([5.4, -9.8, -0.6, -8], 1.5, dark).line([-3.4, -8, -8, -8.6], 1.5, dark)
    } else {
      const u = h > 0.45 ? -1 : 1 // laughing eyes bend up, sleeping ones down
      for (const ex of [2.2, -5.4]) g.plain(() => g.curve(ex - 3, -4 - u * -0.6, ex, -4 + u * 3.2, ex + 3, -4 - u * -0.6, 1.5, INK))
    }
    ctx.restore()

    // Fire from the mouth to the foot of the cauldron
    const mouth = [head[0] - 15, head[1] + 8]
    if (blow > 0.05) {
      g.plain(() => {
        for (const [size, color] of [[1.32, lineOf('#f4371f')], [1.12, '#f4371f'], [0.86, '#ff9d2e'], [0.52, '#ffe45e'], [0.24, '#ffffff']])
          for (let i = 0; i < 15; i++) {
            const s = i / 14
            if (s > blow * 1.2) break
            const fx = mix(mouth[0], 5, s) + Math.sin(s * 8 - t * 17) * s * 2
            const fy = mix(mouth[1], 64, s * (0.5 + 0.5 * s))
            g.dot(fx, fy, (2.4 + s * 5 + Math.sin(t * 25 + i * 2) * 0.7) * size, color)
          }
      })
      k.shine(6, 56, 40, '#ffae3c', 0)
      if (k.every(16)) k.spark(x + 5 + Math.random() * 10, y + 60)
    }
    if (h > 0.1) fire(g, 6, 69, 26, (5 + rig.brew * 5 + blow * 10) * h, t)

    // The cauldron
    for (const lx of [-2.4, 14.4]) g.oval(lx, 66.6, 2.2, 3.2, '#3a3560')
    g.shape((q) => { q.moveTo(-5, 47.6); q.bezierCurveTo(-10, 58, -4, 66.4, 6, 66.4); q.bezierCurveTo(16, 66.4, 22, 58, 17, 47.6) }, g.across(-8, 20, '#8a84b8', '#5a5490', '#3a3560'))
    g.plain(() => g.oval(-2.6, 54, 1.5, 4, 'rgba(255, 255, 255, 0.45)', 0.2))
    if (h > 0.2) g.plain(() => g.alpha(0.6 * h, () => g.curve(-3.4, 61, 6, 68, 15.4, 61, 2.6, '#ff9d2e')))
    g.oval(6, 47, 13.4, 4, '#6a64a0').oval(6, 46.4, 10.8, 2.8, blend('#3a6a70', rig.hue, 0.3 + rig.brew * 0.7 * Math.max(0.3, h)))
    g.plain(() => {
      for (let i = 0; i < 4; i++) { const a = rig.swirl * 2.6 + i * 1.57; g.oval(6 + Math.cos(a) * 6.6, 46.4 + Math.sin(a) * 1.5, 1.7, 0.6, 'rgba(255, 255, 255, 0.65)') }
      const boil = (0.25 + rig.brew) * Math.max(0.15, h)
      for (let i = 0; i < 6; i++) { const f = (t * (0.3 + boil * 1.1) + i / 6) % 1; g.alpha((1 - f) * Math.min(1, boil * 1.4), () => { const bx = -2.6 + i * 3.5 + Math.sin(t + i) * 0.7; const by = 45.6 - f * 13 * boil; const r = 1 + f * 1.8; g.dot(bx, by, r, shade(rig.hue, 0.35)).dot(bx - r * 0.3, by - r * 0.3, r * 0.3, '#ffffff') }) }
    })
    ctx.restore()

    k.glow(x + 6, y + 60, 14 + h * (24 + rig.brew * 12) + blow * 26, '#ffb05c')
    k.glow(x + 6, y + 44, 12 + h * 16, rig.hue)
    k.glow(x + 50, y + 60, 30, '#ffd98a')
    k.bloom(x + 6, y + 60, 20 * h + blow * 34, '#ff9a3a')
    k.bloom(x + 6, y + 42, 16 * h, rig.hue)
    if (blow > 0.1) k.shine(x + 4, y + 56, 46, '#ffae3c', blow * 0.65)
    if (on && k.every(1.2 + rig.brew * 2.4)) k.smoke(x + 6, y + 40, shade(rig.hue, 0.6), 0.9)
    if (h < 0.2) {
      if (k.every(0.4)) k.smoke(x + head[0] - 16, y + head[1], '#ffffff', 0.6)
      for (let i = 0; i < 2; i++) { const f = (t * 0.28 + i / 2) % 1; k.say('Z', x + 8 - f * 6, y + 42 - f * 17, 5 + f * 5, Math.sin(f * Math.PI)) }
    }
  },

  tasks: (rig, minutes, calm) => ({
    wipe: [0.7], drink: [0.5 * calm],
    feed: [2.2, () => [['go', 'barrel', ''], ['pickfish', 1], ['go', 'snout'], ['tease', between(0.8, 1.6)], ['tossfish', 1.5], ['nod', 1]]],
    coax: [rig.brew < 0.45 ? 7 : 1.6, () => [['go', 'side', 'wand'], ['coax', 2.6], ['shield', 2]]],
    stir: [1.8, () => [['go', 'side', 'paddle'], ['stirpot', between(2.6, 4.4)]]],
    herbs: [1.8, () => [['go', 'barrel', 'herbs'], ['go', 'side'], ['sprinkle', 1.7], ['shield', 0.9]]],
    brush: [1.8, () => [['go', 'flank', 'brush'], ['brush', between(3, 5)], ['nod', 0.9]]],
    tickle: [1.2, () => [['go', 'foot', 'feather'], ['tickle', 2.6], ['duck', 1.8]]],
    pet: [1.5 * calm, () => [['go', 'snout', ''], ['pet', between(2.4, 3.6)]]],
    read: [0.9 * calm, () => [['go', 'watch', 'tome'], ['spell', between(2.6, 4)]]],
  }),
  acts: {
    pickfish: { pose: ({ f, near, x }) => { const d = Math.sin(f * Math.PI); return { ...near(8, -18 + d * 3, 1, -9), lean: x(d * 0.2), squash: -d * 0.04, lookY: 0.2 } }, run: ({ s, once, tell }) => once(0, 0.5, () => { s.held = 'fish'; tell('splosh') }) },
    // Holds the fish up; the dragon's eyes grow
    tease: { pose: ({ t, near, x }) => ({ ...near(6 + Math.sin(t * 5) * 2.4, -27 + Math.cos(t * 5) * 1.2, -1, -10), lookX: x(1), lookY: -1.1, tilt: Math.sin(t * 5) * 0.06, squash: Math.sin(t * 10) * 0.03, smile: 1, brow: 0.8 }) },
    tossfish: { pose: ({ f, near, x }) => { const back = f < 0.35 ? f / 0.35 : 0; const out = f >= 0.35 && f < 0.7 ? 1 : 0; return { ...near(5 - back * 6 + out * 4, -20 - out * 6, 0, -9), lean: x(-back * 0.18 + out * 0.16), squash: back * 0.1 - out * 0.1, lookX: x(1), lookY: -1.1, smile: 1, mouth: out * 0.7, brow: 0.9 } }, run: ({ s, rig, once, tell }) => { once(0, 0.38, () => { s.held = ''; tell('throwfish') }); once(1, 0.58, () => { rig.chomp = 1; rig.needle = Math.min(1, rig.needle + 0.25); tell('chomp') }) } },
    coax: { pose: ({ t, f, near, x }) => ({ ...near(7 + Math.cos(t * 6) * 3, -24 + Math.sin(t * 6) * 3 - (f > 0.8 ? 4 : 0), -3 + Math.sin(t * 3) * 1.4, -15), lean: x(f > 0.8 ? 0.16 : -0.05), tilt: Math.sin(t * 3) * 0.07, lookX: x(1), lookY: -1, mouth: Math.max(0, Math.sin(t * 9)) * 0.8, brow: 0.6, squash: Math.sin(t * 6) * 0.03 }), run: ({ rig, t, once, tell }) => { once(Math.floor(t / 0.7), 0, () => tell('wand')); if (t > 2.05 && !(rig.breath > 0)) { rig.breath = 1; rig.flare = 1; tell('breathe') } } },
    // An arm before the face: it is hot
    shield: { pose: ({ t, near, x }) => ({ ...near(3.4, -20, -2, -11), turn: x(0.6), lean: x(-0.14 + Math.sin(t * 20) * 0.012), eyes: t % 1.2 < 0.5 ? 0 : 1, smile: 0.7, squash: 0.06, brow: 0.5 }) },
    stirpot: { pose: ({ t, near, x }) => ({ ...near(12 + Math.cos(t * 4) * 3, -23 + Math.sin(t * 4), 8 + Math.cos(t * 4) * 2.4, -17 + Math.sin(t * 4)), lean: x(0.13 + Math.cos(t * 4) * 0.09), squash: Math.sin(t * 4) * 0.04, tilt: Math.cos(t * 4) * 0.05, brow: -0.3, smile: 0.5 }), run: ({ rig, dt, t, once, tell }) => { rig.swirl += dt * 1.8; once(Math.floor(t / 1.57), 0, () => tell('stir')) } },
    sprinkle: { pose: ({ f, t, near, x }) => { const u = Math.min(1, f * 2); return { ...near(11, -26 + Math.sin(t * 16) * 1.4 * u, 0, -9), lean: x(0.1), lookY: -0.2, smile: 0.9, brow: 0.8, mouth: f > 0.6 ? 0.7 : 0 } }, run: ({ s, rig, t, f, once, tell }) => { if (f < 0.55) once(Math.floor(t / 0.2), 0, () => tell('herb')); else once(100, 0.6, () => { s.held = ''; rig.hue = ['#5af0a0', '#ff7ad0', '#ffd23c', '#6fc8ff', '#c08aff'].filter((h) => h !== rig.hue)[(Math.random() * 4) | 0]; rig.brew = Math.min(1, rig.brew + 0.15); tell('poof') }) } },
    brush: { pose: ({ t, near, x }) => { const v = Math.sin(t * 7); return { ...near(9 + v * 1.6, -20 + v * 5.4, 6 + v, -15 + v * 4), turn: x(0.75), lean: x(0.1 + v * 0.05), squash: v * 0.05, lookY: -0.4 + v * 0.3, smile: 0.9, tilt: v * 0.05 } }, run: ({ rig, t, once, tell }) => { rig.shine = Math.min(1, rig.shine + 0.05); once(Math.floor(t / 0.9), 0, () => tell('brush')) } },
    tickle: { pose: ({ t, near, x }) => ({ ...near(9 + Math.sin(t * 15) * 1.8, -8 + Math.cos(t * 11) * 1.4, 0, -9), lean: x(0.24), squash: 0.12, lookX: x(1), lookY: 0.6, smile: 1, mouth: 0.3, tilt: Math.sin(t * 7) * 0.06, eyes: t % 1.5 < 0.3 ? 0 : 1 }), run: ({ rig, t, f, once, tell }) => { rig.giggle = Math.min(1, 0.35 + f); once(Math.floor(t / 0.5), 0, () => tell('giggle')); if (f > 0.96 && !(rig.sneeze > 0)) { rig.sneeze = 1; rig.giggle = 0; rig.breath = 0.6; rig.flare = 1; tell('sneeze') } } },
    // It sneezed: down, and then a black face
    duck: { pose: ({ f, near, x }) => (f < 0.45 ? { lx: -5, ly: -20, rx: 5, ry: -20, squash: 0.3, eyes: 0, turn: x(0.2), smile: -0.6, mouth: 0.4 } : { ...near(6, -9, -5, -8), turn: x(0.1), eyes: Math.sin(f * 40) > 0.4 ? 0 : 1, smile: 1, tilt: Math.sin(f * 24) * 0.09, squash: Math.sin(f * 24) * 0.03 }) },
    pet: { pose: ({ t, near, x }) => { const v = Math.sin(t * 4); return { ...near(9 + v * 2, -20 + Math.abs(v) * 1.4, 4, -15), lean: x(0.08), smile: 1, eyes: t % 2.4 < 1.2 ? 0 : 1, tilt: x(0.1) + v * 0.03, brow: 0.6 } }, run: ({ rig, t, once, tell }) => { rig.near = 1; once(Math.floor(t / 1.1), 0, () => tell('purr')) } },
    spell: { pose: ({ t }) => ({ turn: 0.35, lx: -4.4, ly: -11.4, rx: 7 + Math.sin(t * 2.6) * 1.4, ry: -20 + Math.cos(t * 5) * 2, lookX: Math.sin(t * 1.4) > 0.3 ? 1.3 : -0.4, lookY: Math.sin(t * 1.4) > 0.3 ? -0.6 : 0.9, mouth: Math.max(0, Math.sin(t * 10)) * 0.7, brow: 0.3 }), run: ({ t, once, tell }) => once(Math.floor(t / 0.8), 0, () => tell('wand')) },
  },
  tools: {
    fish: ({ g, front, t }) => { const [x, y] = front; g.ctx.save(); g.ctx.translate(x, y - 5); g.ctx.rotate(-Math.PI / 2 + Math.sin(t * 13) * 0.2); g.shape((c) => { c.moveTo(-4, 0); c.lineTo(-9, -3.6); c.lineTo(-9, 3.6) }, '#3f94d8').oval(0.6, 0, 6.6, 3.3, g.down(-3, 3, '#bfeaff', '#6fc4f0', '#3f94d8')); g.plain(() => g.dot(4, -0.8, 1.2, '#ffffff').dot(4.2, -0.8, 0.7, INK)); g.ctx.restore() },
    wand: ({ g, front, dir, step, t }) => { const [x, y] = front; const [tx, ty] = [x + dir * 5, y - 5.6]; g.line([x - dir, y + 1, tx, ty], 1.5, TIMBER); if (step !== 'go') { twinkle(g, tx, ty, 4 + Math.sin(t * 13), MOON); for (let i = 1; i < 4; i++) g.alpha(1 - i * 0.25, () => twinkle(g, tx + Math.cos(t * 6 - i * 0.6) * 5, ty + Math.sin(t * 6 - i * 0.6) * 5, 2.8 - i * 0.5, i % 2 ? RUNE : '#ff9af0')) } },
    paddle: ({ g, front, rear, step }) => { const [ax, ay] = rear; const [bx, by] = front; if (step === 'stirpot') g.line([(ax + bx) / 2 - 1, by - 6, bx + 3, by + 9], 2, '#c4824e'); else g.line([ax, ay + 4, bx, by - 8], 2, '#c4824e').oval(bx, by - 10, 2.4, 3.6, '#c4824e', 0.2) },
    herbs: ({ g, front }) => { const [x, y] = front; for (const a of [-0.6, 0, 0.6]) leaf(g, x, y, a, 7, 2.4, a ? LEAF : '#8aea6a'); g.box(x - 1.4, y - 1, 2.8, 2.4, 0.7, VELVET) },
    brush: ({ g, front, dir }) => { const [x, y] = front; g.box(x + dir * 0.4 - (dir < 0 ? 3 : 0), y - 5, 3, 10, 1.2, '#c4824e').box(x + dir * 3.4 - (dir < 0 ? 2.6 : 0), y - 4.6, 2.6, 9.2, 0.6, '#fff3d6') },
    feather: ({ g, front, dir, t }) => { const [x, y] = front; g.ctx.save(); g.ctx.translate(x, y); g.ctx.rotate(dir * (1.1 + Math.sin(t * 15) * 0.2)); leaf(g, 0, 0, 0, 12, 3.4, '#ff8cc6'); g.ctx.restore() },
    tome: ({ g, p }) => { const [x, y] = [p.lx, p.ly + p.bob]; g.box(x - 5, y - 3, 11, 7, 1, '#8a2f6a').box(x - 4.2, y - 4, 4.6, 6.6, 0.5, '#fff3d6').box(x + 0.6, y - 4, 4.6, 6.6, 0.5, '#fff3d6') },
  },
  answers: {
    splosh: ({ throwOne, M }) => { for (let i = 0; i < 5; i++) throwOne({ kind: 'drop', x: M.x - 34, y: M.y + 42, vx: (Math.random() - 0.5) * 40, vy: -24 - Math.random() * 20, c: '#6fc4f0' }); return 'splash' },
    throwfish: ({ throwOne, x, y }) => { throwOne({ kind: 'fish', x: x + 8, y: y - 28, vx: 34, vy: -22, g: 60, life: 0.36, spin: 12, c: '#6fc4f0' }); return 'whoosh' },
    chomp: ({ star, M }) => { star(M.x + 14, M.y + 18, 'heart'); star(M.x + 24, M.y + 8, 'heart'); return 'chomp' },
    wand: ({ k, x, y }) => { k.crumb(x + 12, y - 28, Math.random() < 0.5 ? MOON : RUNE); return 'chime' },
    breathe: () => 'breathe',
    stir: () => 'stir',
    herb: ({ k, M }) => { k.crumb(M.x + 4, M.y + 38, Math.random() < 0.5 ? LEAF : '#8aea6a') },
    poof: ({ k, M, throwOne }) => { for (let i = 0; i < 7; i++) k.smoke(M.x - 2 + Math.random() * 16, M.y + 40, ['#ffb0e0', '#fff0a0', '#b0f0ff'][i % 3], 1.3); for (let i = 0; i < 8; i++) throwOne({ x: M.x + 6, y: M.y + 42, vx: (Math.random() - 0.5) * 60, vy: -34 - Math.random() * 30, c: i % 2 ? '#ffffff' : MOON }); return 'poof' },
    brush: ({ k, M }) => { k.crumb(M.x + 54, M.y + 44, '#ffffff'); return 'brush' },
    giggle: () => 'giggle',
    sneeze: ({ k, M, throwOne }) => { for (let i = 0; i < 8; i++) k.smoke(M.x + 6 + Math.random() * 20, M.y + 24 + Math.random() * 20, '#5a4a6a', 1.2); for (let i = 0; i < 12; i++) throwOne({ x: M.x + 10, y: M.y + 28, vx: -20 - Math.random() * 60, vy: -30 + Math.random() * 50, c: i % 2 ? '#ffe45e' : '#ff8420' }); return 'sneeze' },
    purr: ({ star, M }) => { star(M.x + 6 + Math.random() * 14, M.y + 24, 'heart'); return 'purr' },
    good: ({ star, x, y }) => star(x + 9, y - 30),
    sweat: ({ throwOne, x, y }) => { for (const v of [-1, 1]) throwOne({ kind: 'drop', x: x + v * 6, y: y - 28, vx: v * 14, vy: -16, g: 70, life: 0.7, c: '#5cc8ff' }) },
  },
  /** The stand-in: a small ghost in a wizard's hat. */
  helper(g, p, t) {
    const { ctx } = g
    const dir = p.turn < 0 ? -1 : 1
    const up = Math.sin(t * 2.6) * 1.6
    ctx.save()
    ctx.translate(0, -3 + up)
    ctx.rotate(p.lean)
    ctx.scale(1 + p.squash * 0.5, 1 - p.squash)
    g.ink = 0.85
    const arm = (hx, hy, s) => g.curve(s * 5, -11, s * 7 + hx * 0.2, -8, hx, hy - up + 3, 3, '#dfe6ff')
    if (dir > 0) arm(p.lx, p.ly, -1)
    else arm(p.rx, p.ry, 1)
    g.shape((c) => {
      c.moveTo(-8, -15)
      c.bezierCurveTo(-8.4, -27, 8.4, -27, 8, -15)
      c.lineTo(8.4, -3)
      for (let i = 0; i < 4; i++) c.quadraticCurveTo(8.4 - i * 4.2 - 2.1, (i % 2 ? -6 : 1) + Math.sin(t * 5 + i) * 0.9, 8.4 - (i + 1) * 4.2, -3)
    }, g.across(-8, 8, '#ffffff', '#eef2ff', '#c3ccf4'))
    g.plain(() => {
      for (const s of [-1, 1]) { const ex = dir * 2.2 + s * 3; if (p.eyes > 0.25) g.oval(ex, -16.6 + p.lookY * 0.5, 1.4, 2.1, INK).dot(ex - 0.4, -17.4, 0.5, '#ffffff'); else g.curve(ex - 1.5, -16.4, ex, -15, ex + 1.5, -16.4, 0.9, INK) }
      g.oval(dir * 2.2, -12.4, 1.1, 0.7 + p.mouth, '#8a4a7a').oval(dir * 2.2 - 5, -13.4, 1.4, 0.8, '#ffb0d0').oval(dir * 2.2 + 5, -13.4, 1.4, 0.8, '#ffb0d0')
    })
    ctx.translate(0, 0.4)
    wizardHat(g, PLUM, { turn: p.turn * 0.4 }, MOON)
    if (dir > 0) arm(p.rx, p.ry, 1)
    else arm(p.lx, p.ly, -1)
    g.ink = 0
    ctx.restore()
  },
}

export const THEMES = [factory, office, kitchen, spellworks]
export const themeById = (id) => THEMES.find((t) => t.id === id) ?? THEMES[0]
