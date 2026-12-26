// Text on the canvas: a round bold face for signs, a plain one for sentences, both from the system. Sizes are in units of the picture.

const HEAD = '"Arial Rounded MT Bold", ui-rounded, "Trebuchet MS", system-ui, sans-serif'
const BODY = '"Trebuchet MS", "Lucida Grande", Verdana, system-ui, sans-serif'
const ruler = document.createElement('canvas').getContext('2d')
const widths = new Map()

// System typefaces space their letters by the size on the screen, so text is measured and drawn in
// real pixels and only then placed in the picture's units.
let unit = 3
export function setUnit(pixels) {
  if (pixels !== unit) widths.clear()
  unit = pixels
}
// The heading face is bold by itself: it comes in one weight only
const fontOf = (size, weight) => `${Math.round(size * unit * 4) / 4}px ${weight >= 600 ? HEAD : BODY}`

/** Width in units. */
export function measure(text, size, weight = 500) {
  const font = fontOf(size, weight)
  const key = `${font}|${text}`
  let w = widths.get(key)
  if (w === undefined) {
    ruler.font = font
    w = ruler.measureText(text).width
    if (widths.size > 1500) widths.clear()
    widths.set(key, w)
  }
  return w / unit
}

/** Cuts to a width, with an ellipsis. */
export function fit(text, width, size, weight) {
  text = String(text)
  if (measure(text, size, weight) <= width) return text
  let n = text.length
  while (n > 1 && measure(`${text.slice(0, n)}…`, size, weight) > width) n--
  return `${text.slice(0, n).trimEnd()}…`
}

export function wrap(text, width, maxLines, size, weight) {
  const all = String(text).split(' ')
  const lines = []
  let line = ''
  for (let i = 0; i < all.length; i++) {
    const next = line ? `${line} ${all[i]}` : all[i]
    if (measure(next, size, weight) <= width) {
      line = next
      continue
    }
    if (lines.length === maxLines - 1) return [...lines, fit(line ? `${line} ${all.slice(i).join(' ')}` : all.slice(i).join(' '), width, size, weight)]
    if (line) lines.push(line)
    line = fit(all[i], width, size, weight)
  }
  if (line) lines.push(line)
  return lines
}

/** y is the middle of the small letters' line, which is what looks centred. */
export function drawText(ctx, text, x, y, color, { size = 5, weight = 500, align = 'left', edge = '', width = 1.3 } = {}) {
  ctx.save()
  ctx.translate(x, y + size * 0.35)
  ctx.scale(1 / unit, 1 / unit)
  ctx.font = fontOf(size, weight)
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  if (edge) {
    ctx.strokeStyle = edge
    ctx.lineWidth = width * 2 * unit
    ctx.lineJoin = 'round'
    ctx.strokeText(text, 0, 0)
  }
  ctx.fillStyle = color
  ctx.fillText(text, 0, 0)
  ctx.restore()
}
