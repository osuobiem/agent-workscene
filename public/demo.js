// Invented workers, for looking at the place without real ones. Nothing here comes from the server.
const MIN = 60_000

const CAST = [
  // state, task, issue, sentence, model, minutes
  ['writing', 'Album covers fit small screens', 412, 'Edits album-cover.tsx and 2 more', 'Opus 5.6', 34],
  ['reading', 'Playlists for rainy days', 415, 'Reads playlists.md', 'Sonnet 5.6', 9],
  ['testing', 'The player remembers its volume', 409, 'Tests player.test.ts', 'Opus 5.6', 51],
  ['thinking', 'Friends can swap a playlist', 418, 'Thinks about the next step', 'Opus 5.6', 17],
  ['machine', 'Faster list of songs', 402, 'Runs a full check', 'Opus 5.6', 72],
  ['testing', 'Export the week in music', 420, 'Builds the app', 'Haiku 5.5', 26],
  ['waiting', 'Photos load in the right order', 421, 'Waits for you', 'Sonnet 5.6', 41],
  ['stuck', 'Mystery of the song that plays twice', 399, 'No step for a while. Last: Searches the code', 'Opus 5.6', 95],
  ['delivering', 'Clear words when a song is missing', 424, 'Opened pull request #431', 'Opus 5.6', 63],
]
const NAMES = ['Biscuit', 'Rivet', 'Mango', 'Noodle', 'Pepper', 'Gizmo', 'Waffle', 'Tofu', 'Clover', 'Sprocket', 'Hazel', 'Pickle', 'Ziggy']
const STEPS = [
  ['read', 'Reads the brief and the issue'], ['read', 'Searches the code'], ['read', 'Reads song-list.tsx and 3 more'], ['think', 'Asks the advisor'],
  ['write', 'Edits song-list.tsx'], ['test', 'Tests song-list.test.ts'], ['write', 'Edits song-list.tsx and en-GB.ts'], ['test', 'Checks types, lint and format'], ['ship', 'Commits the work'], ['read', 'Looks over the changes'],
]

function worker(i, [state, title, issue, now, model, minutes], t) {
  const started = t - minutes * MIN
  const done = state === 'finished'
  const steps = STEPS.map(([kind, text], n) => ({ t: t - (STEPS.length - n) * 47_000, end: t - (STEPS.length - n) * 47_000 + 9000 + n * 900, kind, tool: 'Bash', text, failed: n === 5 }))
  return {
    id: `demo-${i}`, name: NAMES[i % NAMES.length], look: ((i + 3) * 2654435761) >>> 0, color: (i * 5) % 12, helper: false, title, project: 'jukebox',
    issues: [{ number: issue, title, url: '' }], model, state, now, since: t - 65_000, job: state === 'machine' ? 'running' : '',
    started, last: t - 5000, finishedAt: done ? t - ((i * 3) % 20) * MIN - 9000 : 0, stepCount: 20 + minutes, steps: steps.reverse(),
    files: ['song-list.tsx', 'song-list.test.ts', 'en-GB.ts', 'notes.md'], branch: `demo-${issue}`,
    pr: state === 'delivering' || done ? { number: 431 + i, url: '' } : null,
  }
}

const boss = (id, name, title, look, state, now, workers, started) => ({
  id, owner: `boss:${id}`, boss: name, look, name: title, state, now, last: Date.now(), steps: [], started, live: workers.filter((w) => w.state !== 'finished').length, workers,
})

/** Calls `send` with a new state now and every few seconds. ?empty=1: nobody. ?controls=1..4 */
export function startDemo(send, params) {
  const empty = params.get('empty') === '1'
  const many = Math.max(1, Math.min(4, Number(params.get('controls')) || 2))
  const born = Date.now()
  let round = 0
  let cast = CAST.map((c) => [...c])
  const make = () => {
    const t = Date.now()
    const all = empty ? [] : cast.map((c, i) => worker(i, [c[0], c[1], c[2], c[3], c[4], c[5] + (t - born) / MIN], t))
    const finished = [0, 1, 2, 3].map((n) => worker(20 + n, ['finished', ['Tidy the footer', 'Sort songs by length', 'Undo for deleted songs', 'Friendlier empty pages'][n], 390 + n, 'Handed in the work', 'Opus 5.6', 40 + n * 13], born))
    const old = [0, 1, 2].map((n) => ({ ...worker(30 + n, ['finished', 'An older task', 380 + n, 'Handed in the work', 'Sonnet 5.6', 200], born), finishedAt: new Date(t).setHours(0, 5 + n, 0, 0) }))
    const parts = Array.from({ length: many }, () => [])
    all.forEach((w, i) => parts[many === 1 ? 0 : i < 5 ? 0 : 1 + ((i - 5) % (many - 1))].push(w))
    const heads = [['Sessions'], ['Player and playlists', 'Captain Brass', 'writing', 'Briefs a new worker'], ['Night shift fixes', 'Madame Plum', 'waiting', 'Keeps an eye on the workers'], ['Sharing', 'Chief Walnut', 'reading', 'Reads the reports']]
    const controls = parts.map((p, n) => {
      const [title, name, state, now] = heads[n]
      const c = boss(`demo-control-${n}`, name, title, 700 + n * 37, empty ? 'asleep' : state, empty ? 'Dozes off' : now, [...p, ...(n === 0 ? [...finished, ...old] : [])], n)
      // The first room is for sessions without workers of their own: nobody leads it
      return n === 0 ? { ...c, owner: null, boss: null, state: empty ? 'asleep' : 'working' } : c
    })
    const holder = all.find((w) => w.state === 'machine')
    const on = (...s) => all.filter((w) => s.includes(w.state)).length
    send({
      v: 1, loading: false,
      machine: { holder: holder ? { owner: holder.id, text: holder.now, since: born - 4 * MIN } : null, queue: [], more: on('testing') },
      counts: { working: on('arriving', 'writing', 'reading', 'testing', 'thinking', 'machine', 'delivering'), waiting: on('waiting', 'stuck'), done: 7 + cast.filter((c) => c[0] === 'finished').length },
      controls: empty ? controls.slice(0, 1) : controls,
    })
  }
  make()
  if (params.get('freeze') === '1' || empty) return
  // A small story: somebody new, somebody done, the machine changes hands.
  const story = [
    () => cast.push(['arriving', 'A fresh pair of eyes on lyrics', 430, 'Reads the brief', 'Opus 5.6', 0]),
    () => Object.assign(cast[4], { 0: 'finished', 3: 'Handed in the work' }) && Object.assign(cast[5], { 0: 'machine', 3: 'Builds the app' }),
    () => Object.assign(cast[9], { 0: 'reading', 3: 'Reads lyrics.ts and 2 more' }) && Object.assign(cast[1], { 0: 'writing', 3: 'Edits playlists.ts' }),
    () => Object.assign(cast[3], { 0: 'testing', 3: 'Tests playlists.test.ts' }),
    () => Object.assign(cast[2], { 0: 'delivering', 3: 'Opened pull request #433' }) && Object.assign(cast[8], { 0: 'finished', 3: 'Handed in the work' }),
  ]
  setInterval(() => {
    const act = story[round++]
    if (act) act()
    // After a quiet while the story begins again
    if (round > story.length + 5) {
      round = 0
      cast = CAST.map((c) => [...c])
    }
    make()
  }, 9000)
}
