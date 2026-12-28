// Finds the sessions and their workers on disk, keeps their records up to date, and makes
// the one snapshot the page gets. Everything in the snapshot has been through redact.mjs.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Issues } from './issues.mjs'
import { Machine, openMachine } from './machine.mjs'
import { bossRoster, hash, workerRoster } from './names.mjs'
import { Projects, wanted } from './projects.mjs'
import { clean } from './redact.mjs'
import { applyLine, newRecord } from './record.mjs'
import { decideBoss, decideSession, decideState, isFinished } from './state.mjs'
import { Tail } from './tail.mjs'

const HOUR = 3_600_000
const SCAN_EVERY = 4000 // look for new sessions and workers
const BUDGET = 6 * 1024 * 1024 // bytes read in one tick, so the first look is spread out
const COLD_EVERY = 60_000 // the same for sessions that have been silent for longer than we show
const MAIN_TAIL = 768 * 1024 // a session's own file can be huge: only its end is read

const stat = (file) => {
  try {
    return fs.statSync(file)
  } catch {
    return null
  }
}
/** The page tells people apart by a short hash; the real ids stay here. */
const keys = new Map()
const key = (id) => {
  if (!id) return null
  let k = keys.get(id)
  if (!k) keys.set(id, (k = createHash('sha256').update(id).digest('hex').slice(0, 10)))
  return k
}
/** A session itself, as the owner of a job and as one of the people. */
const ownerOf = (sid) => `boss:${sid}`
const list = (dir) => {
  try {
    return fs.readdirSync(dir)
  } catch {
    return []
  }
}
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/** "Do this (#12, #14)" -> its issue numbers. */
export function issuesIn(description) {
  const text = typeof description === 'string' ? description : ''
  const range = /#(\d{1,6})\s*[-–]\s*#(\d{1,6})/.exec(text)
  if (range && Number(range[2]) > Number(range[1]) && Number(range[2]) - Number(range[1]) < 12)
    return Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, i) => Number(range[1]) + i)
  return [...new Set([...text.matchAll(/#(\d{1,6})\b/g)].map((m) => Number(m[1])))]
}

const modelName = (id) => {
  const m = /(fable|opus|sonnet|haiku)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id)
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}` : clean(id, 40)
}

export class Workforce {
  constructor(settings, dir) {
    this.settings = settings
    this.sessions = new Map() // session id -> { id, born, main, title, workers }; no workers: it works itself
    this.cold = new Map() // folder of a silent session -> when we last looked
    this.wanted = wanted(settings.projects)
    this.projects = new Projects()
    this.roster = workerRoster()
    this.bosses = bossRoster()
    this.machine = new Machine(settings)
    this.issues = new Issues(settings, dir)
    this.lastScan = 0
    this.loading = true
  }

  tick(now = Date.now()) {
    if (now - this.lastScan >= SCAN_EVERY) {
      this.lastScan = now
      this.scan(now)
    }
    let budget = BUDGET
    let more = false
    const live = []
    for (const session of this.sessions.values()) {
      if (session.main) {
        const s = stat(session.main.file)
        if (s) {
          session.main.mtime = s.mtimeMs
          if (budget > 0) budget -= this.follow(session.main, s.size, budget)
          if (!session.main.loaded) more = true
        }
      }
      for (const w of session.workers.values()) live.push(w)
    }
    // The newest first, so the ones at work appear at once.
    live.sort((a, b) => b.mtime - a.mtime)
    for (const w of live) {
      // Files that have been quiet for long are looked at in the scan only.
      if (w.loaded && now - w.mtime > 5 * 60_000 && now !== this.lastScan) continue
      const s = stat(w.file)
      if (!s) continue
      w.mtime = s.mtimeMs
      if (budget > 0) budget -= this.follow(w, s.size, budget)
      if (!w.loaded) more = true
    }
    this.loading = more
    const asked = live.some((w) => w.rec.jobs.size) || [...this.sessions.values()].some((s) => s.main?.rec.jobs.size)
    this.machine.poll(now, asked)
  }

  follow(target, size, budget) {
    const onLine = (line) => applyLine(target.rec, line, this.settings)
    let r = target.tail.pump(size, onLine, budget)
    if (r.restarted) {
      target.rec = newRecord()
      r = target.tail.pump(size, onLine, budget)
    }
    target.loaded = !r.more
    return r.read
  }

  scan(now) {
    const oldest = now - this.settings.activeHours * HOUR
    const { projectsDir } = this.settings
    const seen = new Set()
    this.found = fs.existsSync(projectsDir)
    for (const project of list(projectsDir)) {
      if (!this.wanted(project)) continue
      const dir = path.join(projectsDir, project)
      const ids = new Set(list(dir).map((f) => /^([0-9a-f-]{36})(?:\.jsonl)?$/.exec(f)?.[1]).filter(Boolean))
      for (const id of ids) this.lookIn(dir, id, now, oldest, seen)
    }
    for (const [id, session] of this.sessions) {
      for (const [wid] of session.workers) if (!seen.has(`${id}/${wid}`)) session.workers.delete(wid)
      if (!session.workers.size && !seen.has(id)) this.sessions.delete(id)
    }
  }

  /** One session: its own file, its workers, its name. */
  lookIn(dir, id, now, oldest, seen) {
    const place = path.join(dir, id)
    if (now - (this.cold.get(place) ?? -Infinity) < COLD_EVERY) return
    const mainFile = `${place}.jsonl`
    const own = stat(mainFile)
    const sub = path.join(place, 'subagents')
    const metas = list(sub).filter((f) => /^agent-[\w-]+\.meta\.json$/.test(f))
    const before = seen.size
    for (const f of metas) this.lookAt(id, sub, f.slice(6, -10), oldest, seen)
    if (own) this.roster.add(ownerOf(id), Math.round(own.birthtimeMs))
    const awake = own && own.mtimeMs >= oldest
    if (awake) seen.add(id)
    if (!awake && seen.size === before) {
      this.cold.set(place, now)
      return
    }
    this.cold.delete(place)
    const session = this.session(id)
    // A session that moves to another folder leaves its old file behind: the newest one counts.
    if (own && session.main?.file !== mainFile && own.mtimeMs > (session.main?.mtime ?? 0))
      session.main = { file: mainFile, mtime: own.mtimeMs, born: own.birthtimeMs, partial: own.size > MAIN_TAIL, loaded: false, tail: new Tail(mainFile, { fromEnd: MAIN_TAIL }), rec: newRecord() }
    const title = path.join(place, 'custom-title.json')
    const t = stat(title)
    if (t && t.mtimeMs > session.titleTime) {
      session.titleTime = t.mtimeMs
      session.title = clean(readJson(title)?.customTitle, 80)
    }
  }

  session(id) {
    let session = this.sessions.get(id)
    if (!session) this.sessions.set(id, (session = { id, title: '', titleTime: 0, main: null, workers: new Map() }))
    return session
  }

  lookAt(sid, dir, wid, oldest, seen) {
    const file = path.join(dir, `agent-${wid}.jsonl`)
    const known = this.sessions.get(sid)?.workers.get(wid)
    const s = stat(file)
    if (!s) return
    this.roster.add(wid, Math.round(s.birthtimeMs))
    this.bosses.add(sid, Math.round(s.birthtimeMs))
    if (s.mtimeMs < oldest) return
    seen.add(`${sid}/${wid}`)
    const metaFile = path.join(dir, `agent-${wid}.meta.json`)
    const m = stat(metaFile)
    if (known) {
      if (m && m.mtimeMs !== known.meta.mtime) known.meta = this.readMeta(metaFile, m.mtimeMs) ?? known.meta
      return
    }
    const session = this.session(sid)
    session.workers.set(wid, {
      id: wid,
      file,
      mtime: s.mtimeMs,
      born: s.birthtimeMs,
      loaded: false,
      meta: (m && this.readMeta(metaFile, m.mtimeMs)) ?? { mtime: 0, finished: false, title: '', issues: [], helper: false },
      tail: new Tail(file),
      rec: newRecord(),
    })
  }

  readMeta(file, mtime) {
    const j = readJson(file)
    if (!j) return null
    return {
      mtime,
      finished: j.finished === true,
      title: clean(j.description, 120),
      issues: issuesIn(j.description),
      // Quick look-ups that a session waits for are errands, not workers at a desk.
      helper: j.requestShape === 'foreground' || (typeof j.agentType === 'string' && !['general-purpose', 'claude'].includes(j.agentType)),
    }
  }

  snapshot(now = Date.now()) {
    const machine = this.settings.heavyScript ? this.lockedMachine(now) : openMachine(this.people(), now, this.settings)
    const midnight = new Date(now).setHours(0, 0, 0, 0)
    const oldest = now - this.settings.activeHours * HOUR
    const sessions = [...this.sessions.values()].map((s) => ({ s, workers: [...s.workers.values()].filter((w) => lastSign(w) >= oldest) }))
    const controls = sessions
      .filter(({ workers }) => workers.length)
      .map(({ s, workers }) => this.control(s, workers, machine, now))
      .sort((a, b) => a.started - b.started || (a.id < b.id ? -1 : 1))
    const alone = sessions
      .filter(({ s, workers }) => !workers.length && s.main?.rec.last >= oldest)
      .map(({ s }) => s)
      .map((s) => this.loner(s, machine, now))
      .sort((a, b) => a.started - b.started || (a.id < b.id ? -1 : 1))
    const live = alone.filter((w) => w.state !== 'finished' && w.state !== 'gone').length
    // Everybody who works without helpers shares one room, which nobody leads.
    if (live || alone.some((w) => w.finishedAt >= midnight))
      controls.unshift({ id: 'floor', owner: null, boss: null, name: 'Sessions', state: live ? 'working' : 'asleep', now: '', steps: [], started: 0, live, workers: alone })
    const all = controls.flatMap((c) => c.workers)
    const own = all.filter((w) => !w.helper)
    const on = (...states) => own.filter((w) => states.includes(w.state)).length
    const pub = (j) => j && { owner: key(j.owner), text: j.text, since: j.since }
    return {
      v: 1,
      loading: this.loading,
      notice: this.notice(controls),
      machine: machine && { holder: pub(machine.holder), queue: machine.queue.map(pub), more: machine.more },
      counts: {
        working: on('arriving', 'reading', 'thinking', 'writing', 'testing', 'machine', 'delivering'),
        waiting: on('queueing', 'waiting', 'stuck'),
        done: own.filter((w) => w.state === 'finished' && w.finishedAt >= midnight).length,
      },
      controls,
    }
  }

  /** Why there may be nobody to see. */
  notice(controls) {
    if (this.loading) return ''
    if (!this.found) return 'folder'
    const files = [...this.sessions.values()].flatMap((s) => [s.main, ...s.workers.values()]).filter((x) => x?.loaded && x.tail.offset > 20_000)
    if (files.length && files.every((x) => !x.rec.last)) return 'format'
    return controls.length ? '' : 'nobody'
  }

  people({ finished = false } = {}) {
    return [...this.sessions.values()].flatMap((s) => [
      ...(s.main ? [{ owner: ownerOf(s.id), rec: s.main.rec }] : []),
      ...[...s.workers.values()].filter((w) => finished || !isFinished(w.rec, w.meta)).map((w) => ({ owner: w.id, rec: w.rec })),
    ])
  }

  lockedMachine(now) {
    const jobs = this.people({ finished: true }).flatMap(({ owner, rec }) => [...rec.jobs].map(([job, j]) => ({ owner, job, t: j.t, words: j.words, text: j.text })))
    const machine = this.machine.view(jobs)
    if (machine) {
      this.forgetJobs(machine, now)
      this.claimForBoss(machine)
    }
    return machine
  }

  /** A job that ended after its worker did is never reported to it: when its process is gone, so is the job. */
  forgetJobs(machine, now) {
    const running = new Set([machine.holder, ...machine.queue].map((j) => j?.job))
    for (const s of this.sessions.values())
      for (const rec of [s.main?.rec, ...[...s.workers.values()].map((w) => w.rec)])
        for (const [id, job] of rec?.jobs ?? []) {
          if (running.has(id)) job.seen = now
          else if (!rec.pending.has(id) && now - (job.seen ?? now) > 60_000) rec.jobs.delete(id)
          else job.seen ??= now
        }
  }

  /** A job nobody called for directly comes from a script. If just one mission control runs something, it is its own. */
  claimForBoss(machine) {
    const running = [...this.sessions.values()].filter((s) => s.main && s.main.rec.background.size + s.main.rec.pending.size > 0)
    if (running.length !== 1) return
    const { rec } = running[0].main
    const since = Math.min(...[...[...rec.background.values()].map((b) => b.t)], ...[...rec.pending.values()].map((p) => p.t))
    for (const j of [machine.holder, ...machine.queue])
      if (j && !j.owner && j.since > since - 5000) Object.assign(j, { owner: ownerOf(running[0].id), text: 'Runs a full check' })
  }

  control(session, shown, machine, now) {
    const workers = shown
      .filter((w) => w.loaded || w.rec.stepCount)
      .map((w) => this.worker(w, session, machine, now))
      .sort((a, b) => a.started - b.started || (a.id < b.id ? -1 : 1))
    const live = workers.filter((w) => w.state !== 'finished' && w.state !== 'gone').length
    const owner = ownerOf(session.id)
    const rec = session.main?.rec ?? newRecord()
    const quietSince = Math.max(rec.last, 0)
    const boss = decideBoss(rec, machine, now, owner, live)
    return {
      id: key(session.id),
      owner: key(owner),
      boss: this.bosses.get(session.id).name,
      look: hash(session.id),
      name: titleOf(session) || 'Mission control',
      state: boss.state,
      now: clean(boss.text),
      last: quietSince,
      steps: publicSteps(rec),
      started: Math.min(...[...session.workers.values()].map((w) => w.born)),
      live,
      workers,
    }
  }

  worker(w, session, machine, now) {
    const s = decideState(w.rec, w.meta, machine, now, this.settings, w.id)
    const place = this.projects.of(w.rec.cwd, now)
    const home = this.projects.of(session.main?.rec.cwd, now)
    return {
      ...this.person(w.id, w.rec, s, machine, now, { title: w.meta.title, issues: w.meta.issues, repo: place.repo || home.repo }),
      helper: w.meta.helper,
      project: home.name || place.name,
      started: w.rec.started || Math.round(w.born),
    }
  }

  /** A session that works by itself: one of the people, not somebody who leads them. */
  loner(session, machine, now) {
    const { rec, born, partial } = session.main
    const id = ownerOf(session.id)
    const { name, repo } = this.projects.of(rec.cwd, now)
    const title = titleOf(session)
    const s = decideSession(rec, machine, now, this.settings, id)
    return {
      ...this.person(id, rec, s, machine, now, { title: title || (name && `Works in ${name}`), issues: issuesIn(title), repo }),
      helper: false,
      project: name,
      // Only the end of a long file was read: there were more steps, and it began earlier.
      more: partial,
      started: Math.min(Math.round(born) || Infinity, rec.started || Infinity),
    }
  }

  person(id, rec, s, machine, now, { title, issues, repo }) {
    const numbers = issues.length ? issues : rec.issues
    const inQueue = machine?.queue.findIndex((j) => j.owner === id) ?? -1
    return {
      id: key(id),
      ...this.roster.get(id), // name, color
      look: hash(id),
      title: title.replace(/\s*\((?:#\d+[\s,–-]*(?:and\s*)?)+\)\s*$/, '') || 'A task without a name',
      issues: numbers.map((n) => this.issues.get(repo || this.settings.repo, n, now)).filter(Boolean),
      model: modelName(rec.model),
      state: s.state,
      now: clean(s.text, 160) || 'Works on the task',
      since: Math.round(s.at) || 0,
      job: machine?.holder?.owner === id ? 'running' : inQueue >= 0 ? 'queued' : '',
      last: rec.last,
      finishedAt: s.state === 'finished' ? s.at : 0,
      stepCount: rec.stepCount,
      steps: publicSteps(rec),
      files: [...rec.files.keys()].slice(-24),
      branch: rec.branch,
      pr: rec.pr,
    }
  }
}

const titleOf = (session) => session.title || session.main?.rec.title || ''

/** When somebody last did something. The date of a file does not tell: copies, moves and updates of
 *  Claude Code touch old files too. Before the first line there is only the birth of the file. */
const lastSign = (w) => w.rec.last || (w.loaded ? w.born : 0)

const publicSteps = (rec) =>
  rec.recent.map((s) => ({ t: s.t, end: s.end, kind: s.kind, tool: s.tool, text: s.text, failed: s.failed === true })).reverse()
