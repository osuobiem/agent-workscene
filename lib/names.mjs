// A made-up nickname, a colour and a look for each worker, all from its id.

const WORKERS = (
  'Biscuit Noodle Pixel Waffle Rivet Mango Pepper Sprocket Tofu Nugget Button Clover Dumpling Fig Gizmo Hazel ' +
  'Inky Jellybean Kiwi Lentil Maple Nutmeg Olive Pickle Quill Radish Saffron Truffle Umber Velcro Wasabi Yam ' +
  'Ziggy Basil Cobbler Doodle Ember Fizz Ginger Hopper Juniper Kettle Lemon Muffin Nori Oat Pretzel Ravioli ' +
  'Sorrel Tango Turnip Widget Yuzu Acorn Bramble Crumpet Domino Fennel Gumbo Hiccup Marble Pebble Rocket Sesame'
).split(' ')
const BOSSES = 'Captain Brass|Madame Plum|Chief Walnut|Doctor Beam|Major Thistle|Lady Copper|Old Juniper|Baron Mint'.split('|')

export function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  return (h ^ (h >>> 13)) >>> 0
}

/** One of `count` for each id, and none like the `apart` before it. Depends only on the ids and their
 *  order (by birth), not on who is looked at first: a restart changes nobody. */
export function spread(ids, count, apart) {
  const out = new Map()
  const recent = []
  for (const id of ids) {
    const start = hash(id) % count
    let pick = start
    // A step of 7 reaches every place: 7 has no divisor in common with the lists' lengths.
    for (let i = 0; i < count; i++) {
      const candidate = (start + i * 7) % count
      if (!recent.includes(candidate)) {
        pick = candidate
        break
      }
    }
    out.set(id, pick)
    recent.push(pick)
    if (recent.length > apart) recent.shift()
  }
  return out
}

const COLORS = 12 // as many as ACCENTS in public/people.js

/** `born`: Map of id -> time of birth, of everybody there ever was. */
export class Roster {
  constructor(list) {
    this.list = list
    this.born = new Map()
    this.stale = false
  }

  add(id, born) {
    if (this.born.has(id)) return
    this.born.set(id, born)
    this.stale = true
  }

  get(id) {
    if (this.stale) {
      this.stale = false
      const ids = [...this.born].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([x]) => x)
      this.names = spread(ids, this.list.length, this.list.length >> 1)
      this.colors = spread(ids, COLORS, COLORS - 3)
    }
    return { name: this.list[this.names?.get(id) ?? hash(id) % this.list.length], color: this.colors?.get(id) ?? hash(id) % COLORS }
  }
}

export const workerRoster = () => new Roster(WORKERS)
export const bossRoster = () => new Roster(BOSSES)
