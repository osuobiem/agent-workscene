// Drawing tools that work at the screen's own pixels: smooth shapes, colours and stored pictures.
// Every measure is in units of the picture; the canvas is scaled to the device.

export const INK = '#33203c'
export const INK_WIDTH = 0.95 // of the lines around things, in units

/** The dark line around a colour: the colour itself, much deeper. Takes a colour or a gradient made here. */
export const lineOf = (fill) => {
  const c = fill?.base ?? fill
  return typeof c === 'string' && c[0] === '#' && c.length === 7 ? blend(c, '#23132e', 0.72) : null
}

/**
 * The pen. While `g.ink` is above 0, every shape gets a dark line of that width in its own deep
 * colour, as in a cartoon; small and see-through shapes do not.
 */
export function pen(ctx) {
  const g = {
    ctx,
    ink: 0,
    inked(width, draw) {
      const before = g.ink
      g.ink = width
      draw(g)
      g.ink = before
      return g
    },
    /** Fills the path that is there, and lines it. */
    fill(color, size = 9) {
      ctx.fillStyle = color
      ctx.fill()
      const line = g.ink && size > g.ink * 3.4 && lineOf(color)
      if (!line) return g
      ctx.strokeStyle = line
      ctx.lineWidth = g.ink
      ctx.lineJoin = 'round'
      ctx.stroke()
      return g
    },
    /** A box; r is one radius or [topLeft, topRight, bottomRight, bottomLeft]. */
    box(x, y, w, h, r, fill) {
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      return g.fill(fill, Math.min(w, h))
    },
    dot: (x, y, r, fill) => g.oval(x, y, r, r, fill),
    oval(x, y, rx, ry, fill, turn = 0) {
      ctx.beginPath()
      ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, Math.PI * 2)
      return g.fill(fill, Math.min(rx, ry) * 2)
    },
    ring(x, y, r, width, color) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      return g.trace(width, color)
    },
    /** Draws along the path that is there, dark line first. */
    trace(width, color) {
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const line = g.ink && width > g.ink * 1.1 && lineOf(color)
      if (line) {
        ctx.strokeStyle = line
        ctx.lineWidth = width + g.ink
        ctx.stroke()
      }
      ctx.strokeStyle = color
      ctx.lineWidth = line ? width - g.ink * 0.4 : width
      ctx.stroke()
      return g
    },
    /** A round-ended line through points [x, y, x, y, …]. */
    line(points, width, color) {
      ctx.beginPath()
      ctx.moveTo(points[0], points[1])
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
      return g.trace(width, color)
    },
    curve(x0, y0, cx, cy, x1, y1, width, color) {
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.quadraticCurveTo(cx, cy, x1, y1)
      return g.trace(width, color)
    },
    shape(draw, fill) {
      ctx.beginPath()
      draw(ctx)
      ctx.closePath()
      return g.fill(fill)
    },
    alpha(a, draw) {
      const before = ctx.globalAlpha
      const ink = g.ink
      ctx.globalAlpha = before * a
      if (a < 0.75) g.ink = 0
      draw(g)
      ctx.globalAlpha = before
      g.ink = ink
      return g
    },
    /** The bright window on something glossy: strong at the top, gone in the middle. */
    gloss(x, y, w, h, r, strength = 0.6) {
      return g.plain(() => g.box(x, y, w, h, r, g.fade(y, y + h, `rgba(255, 255, 255, ${strength})`, `rgba(255, 255, 255, ${strength * 0.12})`)))
    },
    plain: (draw) => g.inked(0, draw),
    /** Wood grain inside a box. */
    grain(x, y, w, h, color, seed = 1) {
      const rnd = seeded(seed + Math.round(x * 3 + y * 7))
      return g.plain(() => g.alpha(0.32, () => {
        for (let j = y + 1.2; j < y + h - 0.6; j += 1.5 + rnd() * 1.2) {
          const a = x + rnd() * w * 0.4
          const b = Math.min(x + w - 0.5, a + w * (0.25 + rnd() * 0.5))
          g.curve(a, j, (a + b) / 2, j + (rnd() - 0.5) * 1.6, b, j, 0.42, color)
        }
      }))
    },
    /** Draws with a soft shadow. Only for stored pictures: shadows are slow. */
    lifted(blur, dy, draw, color = 'rgba(40, 24, 50, 0.4)') {
      const s = ctx.getTransform().a
      ctx.save()
      ctx.shadowColor = color
      ctx.shadowBlur = blur * s
      ctx.shadowOffsetY = dy * s
      draw(g)
      ctx.restore()
      return g
    },
    // Shaded in steps, like painted cartoon cells; `fade` is the smooth one.
    down: (y0, y1, ...colors) => ramp(ctx.createLinearGradient(0, y0, 0, y1), colors, true),
    fade: (y0, y1, ...colors) => ramp(ctx.createLinearGradient(0, y0, 0, y1), colors),
    across: (x0, x1, ...colors) => ramp(ctx.createLinearGradient(x0, 0, x1, 0), colors, true),
    round: (x, y, r, ...colors) => ramp(ctx.createRadialGradient(x, y, 0, x, y, r), colors, colors.every((c) => c[0] === '#')),
    inside(path, draw) {
      ctx.save()
      ctx.beginPath()
      path(ctx)
      ctx.clip()
      draw(g)
      ctx.restore()
      return g
    },
  }
  return g
}

function ramp(gradient, colors, steps = false) {
  const n = colors.length
  if (steps && n > 1)
    colors.forEach((c, i) => {
      if (i > 0) gradient.addColorStop(i / n + 0.025, c)
      else gradient.addColorStop(0, c)
      if (i < n - 1) gradient.addColorStop((i + 1) / n - 0.025, c)
    })
  else colors.forEach((c, i) => gradient.addColorStop(i / Math.max(1, n - 1), c))
  gradient.base = colors[n >> 1]
  return gradient
}

export function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return c
}

/** Pictures drawn once at the present scale and used again and again. */
export class Album {
  constructor() {
    this.scale = 0
    this.set = '' // the theme's name: pictures of all themes stay, so changing is instant
    this.pictures = new Map()
  }

  at(scale) {
    if (scale !== this.scale) this.pictures.clear()
    this.scale = scale
  }

  /** Puts the picture `key` at x, y; `draw` makes it the first time, with `pad` units of room around it. */
  put(ctx, key, x, y, w, h, draw, pad = 6) {
    const s = this.scale
    key = `${this.set}|${key}`
    let p = this.pictures.get(key)
    if (!p) {
      p = canvas((w + pad * 2) * s, (h + pad * 2) * s)
      const c = p.getContext('2d')
      c.setTransform(s, 0, 0, s, pad * s, pad * s)
      const q = pen(c)
      q.ink = INK_WIDTH
      draw(q)
      if (this.pictures.size > 500) this.pictures.clear()
      this.pictures.set(key, p)
    }
    // On whole device pixels, or it would look soft
    ctx.drawImage(p, Math.round((x - pad) * s) / s, Math.round((y - pad) * s) / s, p.width / s, p.height / s)
  }
}

/** Lighter (amount > 0) or darker (< 0) version of #rrggbb. */
export const shade = (hex, amount) => blend(hex, amount > 0 ? '#ffffff' : '#2a1c3a', Math.abs(amount))

const mixed = new Map() // the same few colours are asked for in every picture

export function blend(a, b, t) {
  const key = `${a}${b}${t}`
  let c = mixed.get(key)
  if (c) return c
  if (mixed.size > 3000) mixed.clear()
  mixed.set(key, (c = blendNew(a, b, t)))
  return c
}

function blendNew(a, b, t) {
  const x = parseInt(a.slice(1), 16)
  const y = parseInt(b.slice(1), 16)
  const mix = (s) => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * t)
  return `#${((mix(16) << 16) | (mix(8) << 8) | mix(0)).toString(16).padStart(6, '0')}`
}

export const clear = (hex, a) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** Dark or white, whichever reads better on a colour. */
export function readable(hex) {
  const n = parseInt(hex.slice(1), 16)
  const lum = [16, 8, 0].map((s) => (((n >> s) & 255) / 255) ** 2.2).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
  return lum > 0.23 ? INK : '#ffffff'
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/** A small repeatable random source. */
export function seeded(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
