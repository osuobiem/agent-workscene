// Where everything stands. Pure numbers: a width, a height and the areas in; places out.
// Rooms are rows of a cut-open building. An aisle at the left links the rows through arches.

export const WALL = 63
const CELL_W = 57
export const CELL_H = 57
const LANE = 23 // wide enough to walk below the name tags
const MACHINE_W = 126
const AISLE = 14
const MIN_AREA = 150

/** Is anybody up? While a mission control is awake the light stays on, also without workers. */
export const awake = (controls) => controls.some((c) => c.live > 0 || (Boolean(c.owner) && c.state !== 'asleep'))

/** The areas a state needs. The room that nobody leads closes while nobody works in it. */
export function areasOf(controls, slotsOf) {
  const areas = controls.map((c) => ({ id: c.id, slots: slotsOf(c), led: Boolean(c.owner) }))
  return areas.filter((a) => a.led || a.slots || areas.length === 1)
}

export function makeLayout(W, availH, areas) {
  const narrow = W < 330
  const rows = [] // each: { rooms: [...], y, h }
  const area = (a, w) => ({ kind: 'area', id: a.id, w, need: Math.max(1, a.slots) })
  if (narrow) {
    for (const a of areas) rows.push({ rooms: [area(a, W)] })
    rows.push({ rooms: [{ kind: 'machine', w: W }] })
  } else {
    const first = Math.max(1, Math.floor((W - MACHINE_W) / MIN_AREA))
    const perRow = Math.max(1, Math.floor(W / MIN_AREA))
    const top = areas.slice(0, first)
    rows.push({ rooms: [...top.map((a) => area(a, Math.floor((W - MACHINE_W) / Math.max(1, top.length)))), { kind: 'machine', w: MACHINE_W }] })
    for (let i = first; i < areas.length; i += perRow) {
      const part = areas.slice(i, i + perRow)
      rows.push({ rooms: part.map((a) => area(a, Math.floor(W / part.length))) })
    }
  }

  const lounge = { wall: narrow ? 88 : 47, floor: 45 }
  const lines = (row) => Math.max(0, ...row.rooms.map((r) => (r.kind === 'area' ? Math.ceil(r.need / cols(r.w)) : 0)))
  const height = (row, extra = 0) => {
    const machine = row.rooms.some((r) => r.kind === 'machine')
    return WALL + Math.max((lines(row) + extra) * CELL_H + LANE, machine ? 104 : 0)
  }
  let total = rows.reduce((s, r) => s + height(r), 0) + lounge.wall + lounge.floor
  // Room to spare: a second line of desks first, then more floor.
  for (const row of rows) {
    row.extra = 0
    const more = height(row, 1) - height(row)
    if (row.rooms.some((r) => r.kind === 'area') && lines(row) < 2 && (total + more <= availH || (narrow && lines(row) === 0))) {
      row.extra = 1
      total += more
    }
  }
  let spare = Math.max(0, availH - total)
  const toLounge = Math.min(40, Math.floor(spare / 2))
  lounge.floor += toLounge
  spare -= toLounge
  const toRow = Math.min(64, Math.floor(spare / rows.length))
  // The last crumbs, so that the picture ends exactly at the edge of the screen
  if (spare - toRow * rows.length < rows.length + 1) lounge.floor += spare - toRow * rows.length

  const deskLines = Math.max(...rows.map((r) => lines(r) + r.extra))
  const out = { W, narrow, deskLines, rooms: [], lanes: [], arches: [], aisle: AISLE, areas: new Map() }
  let y = 0
  rows.forEach((row, n) => {
    const h = height(row, row.extra) + toRow
    const lane = y + h - 5
    out.lanes.push({ top: y, bottom: y + h, y: lane })
    if (n > 0) out.arches.push({ x: AISLE - 10, y, h: WALL })
    let x = 0
    row.rooms.forEach((room, i) => {
      const w = i === row.rooms.length - 1 ? W - x : room.w
      const r = { ...room, x, y, w, h, wall: WALL, row: n, arch: n > 0 && i === 0 }
      out.rooms.push(r)
      if (room.kind === 'area') out.areas.set(room.id, areaPlaces(r, out.areas.size, lines(row) + row.extra, toRow, lane))
      else out.machine = machinePlaces(r, lane, narrow)
      x += w
    })
    y += h
  })
  const h = lounge.wall + lounge.floor
  out.lanes.push({ top: y, bottom: y + h, y: y + h - 8 })
  out.arches.push({ x: AISLE - 10, y, h: lounge.wall })
  const room = { kind: 'lounge', x: 0, y, w: W, h, wall: lounge.wall, row: rows.length, arch: true }
  out.rooms.push(room)
  out.lounge = loungePlaces(room, narrow)
  out.H = y + h
  return out
}

const cols = (w) => Math.max(1, Math.floor((w - 4) / CELL_W))

function areaPlaces(r, area, lineCount, stretch, lane) {
  const n = cols(r.w)
  const cw = Math.min(70, Math.floor((r.w - 4) / n))
  const left = r.x + Math.floor((r.w - cw * n) / 2)
  const gap = Math.floor(stretch / (lineCount + 1))
  const desks = []
  for (let j = 0; j < lineCount; j++)
    for (let i = 0; i < n; i++) {
      const x = left + i * cw + (cw >> 1)
      const y = r.y + WALL + 29 + j * (CELL_H + gap) + Math.min(6, gap) // the feet
      const side = x + (cw >> 1)
      // Where there is room for a speech bubble: over the first line, under the last.
      const talk = j === 0 ? 'above' : j === lineCount - 1 ? 'below' : ''
      desks.push({ x, y, area, row: r.row, cw, talk, via: [{ x: Math.min(side, r.x + r.w - 6), y: lane }, { x: Math.min(side, r.x + r.w - 6), y }] })
    }
  const bw = Math.min(70, r.w - 60)
  const bx = r.x + ((r.w - bw) >> 1)
  const stair = bx + bw + 6
  return {
    room: r,
    desks,
    balcony: { x: bx, y: r.y + 14, w: bw, h: 39, stair },
    boss: { x: bx + (bw >> 1), y: r.y + 49, row: r.row, roam: (bw >> 1) - 14, via: [{ x: stair + 4, y: lane }, { x: stair + 4, y: r.y + 49 }] },
  }
}

function machinePlaces(r, lane, narrow) {
  const x = r.x + r.w - 82
  const y = r.y + WALL - 26
  const foot = y + 70
  // The line gets tighter as it gets longer.
  const spots = new Map()
  const queueY = foot + 38 // low enough to leave the machine in sight
  const queueAt = (i, n) => {
    const step = Math.min(27, Math.floor((r.w - 26) / Math.max(1, n - 1)))
    const x = Math.max(r.x + 10, r.x + r.w - 15 - i * step)
    const key = `${x}`
    if (!spots.has(key)) spots.set(key, { x, y: queueY, row: r.row, talk: '', tight: step < 24, via: [{ x, y: lane }] })
    return spots.get(key)
  }
  const use = { x: x - 9, y: foot + 1, row: r.row, talk: '', via: [{ x: x - 9, y: lane }] }
  const sign = narrow ? { x: r.x + 33, y: r.y + 8, w: 78, h: 31 } : { x: r.x + 5, y: r.y + 5, w: r.w - 10, h: 22 }
  return { room: r, x, y, use, queueAt, queueY, sign }
}

function loungePlaces(r, narrow) {
  const wallY = r.y + r.wall
  const lane = r.y + r.h - 8
  const place = (x, y, more = {}) => ({ x, y, row: r.row, via: [{ x, y: lane }], ...more })
  const doorX = 30
  const door = { x: doorX, y: wallY - 36, ...{ spot: place(doorX + 11, wallY + 4) } }
  const delivery = { x: r.w - 52, y: wallY - 38, spot: place(r.w - 60, wallY + (narrow ? 24 : 14)) }
  const board = { x: doorX + 28, y: wallY - 40, w: narrow ? 62 : 84, h: 34 }
  const shelfX = narrow ? 34 : board.x + board.w + 10
  const shelf = { x: shelfX, y: narrow ? r.y + 6 : r.y + 4, w: (narrow ? r.w - 8 : delivery.x - 10) - shelfX, h: 37 }
  const sofas = []
  const seats = []
  const from = narrow ? 34 : 150
  const to = r.w - 66
  const n = Math.max(1, Math.min(3, Math.floor((to - from + 24) / 84)))
  const sy = wallY + 13
  for (let i = 0; i < n; i++) {
    const x = from + i * 84
    sofas.push({ x, y: sy })
    for (const dx of [10, 29, 48]) seats.push(place(x + dx, sy + 15, { sit: true, via: [{ x: x - 8, y: lane }, { x: x - 8, y: sy + 24 }, { x: x + dx, y: sy + 24 }] }))
  }
  return { room: r, door, delivery, board, shelf, sofas, seats, cat: { x: narrow ? r.w - 28 : 128, y: wallY + 26 }, lane }
}
