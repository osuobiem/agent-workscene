// The one big machine. As a rule it is worked by whoever has a test, a build or another long
// command running. With a lock script it is that script's: who holds the lock, who waits. Then
// command lines are read to match a process to a worker's call, and are never kept or sent.
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { words } from './steps.mjs'

/** ps "etime" ([[dd-]hh:]mm:ss) in milliseconds. */
export function parseElapsed(text) {
  const m = /^(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+)$/.exec(text)
  if (!m) return NaN
  return (((Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0)) * 60 + Number(m[3])) * 60 + Number(m[4])) * 1000
}

/** The processes that are the lock script itself, from `ps -axo pid=,etime=,command=`. */
export function parsePs(output, script, now) {
  const found = []
  for (const line of output.split('\n')) {
    const m = /^\s*(\d+)\s+(\S+)\s+(.*)$/.exec(line)
    if (!m) continue
    const at = m[3].indexOf(script)
    if (at < 0 || !/^(?:\S*sh )?$/.test(m[3].slice(0, at))) continue
    const args = m[3].slice(at + script.length)
    if (!/^\s+\S/.test(args)) continue
    found.push({ pid: Number(m[1]), started: now - parseElapsed(m[2]), words: words(args) })
  }
  return found
}

/** Finds whose call a process is: most words in common, and called before the process began. */
export function matchJob(proc, jobs) {
  let best = null
  let bestScore = 0
  for (const job of jobs) {
    if (job.t > proc.started + 3000) continue
    const theirs = new Set(job.words)
    const common = proc.words.filter((w) => theirs.has(w)).length / Math.max(1, proc.words.length)
    if (common < 0.6) continue
    const near = 1 / (1 + (proc.started - job.t) / 60_000)
    const score = common + near * 0.5
    if (score > bestScore) {
      best = job
      bestScore = score
    }
  }
  return best
}

const MIN = 60_000
const SOON = 4000 // a test or a build goes to the machine after this long
const LATER = 20_000 // any other command after this long

/** Is this step work for the big machine? */
function isHeavy(step, now, inBackground) {
  if (step.tool !== 'Bash' && step.tool !== 'PowerShell') return false
  // A server runs all day in the background, and that is no work.
  if (step.kind === 'wait' || (inBackground && step.server)) return false
  return now - step.t > (step.kind === 'test' ? SOON : LATER)
}

/** Nobody waits for anybody here, so there is no line: the first at the machine keeps it until done,
 *  and `more` counts the others. `people`: [{ owner, rec }] of everybody. */
export function openMachine(people, now, settings) {
  const jobs = []
  const add = (owner, step, limit, inBackground) => {
    if (now - step.t < limit * MIN && isHeavy(step, now, inBackground)) jobs.push({ owner, job: step.id, text: step.text, since: step.t })
  }
  for (const { owner, rec } of people) {
    if (rec.handedInAt) continue
    for (const step of rec.pending.values()) add(owner, step, settings.stuckRunningMinutes, false)
    for (const step of rec.background.values()) add(owner, step, settings.silentMinutes, true)
  }
  jobs.sort((a, b) => a.since - b.since || (a.job < b.job ? -1 : 1))
  return { holder: jobs[0] ?? null, queue: [], more: Math.max(0, jobs.length - 1) }
}

export class Machine {
  constructor(settings) {
    this.script = settings.heavyScript
    this.lock = settings.heavyLock
    this.present = false
    this.procs = []
    this.holderPid = 0
    this.since = 0
    this.lastPs = 0
    this.busy = false
  }

  poll(now, someoneAsked) {
    if (!this.script) return
    this.present = fs.existsSync(this.script)
    if (!this.present) return
    let pid = 0
    let since = 0
    try {
      const file = path.join(this.lock, 'pid')
      pid = Number(fs.readFileSync(file, 'utf8').trim()) || 0
      since = fs.statSync(file).mtimeMs
    } catch {
      /* free, or being taken this very moment */
    }
    const changed = pid !== this.holderPid
    this.holderPid = pid
    this.since = since
    if (!pid && !someoneAsked) {
      this.procs = []
      return
    }
    if (this.busy || (!changed && now - this.lastPs < 8000)) return
    this.busy = true
    this.lastPs = now
    execFile('ps', ['-axo', 'pid=,etime=,command='], { maxBuffer: 16 * 1024 * 1024, timeout: 4000 }, (error, out) => {
      this.busy = false
      if (error) return
      // ps counts whole seconds: keep the first answer for a process, so it does not jitter.
      const before = new Map(this.procs.map((p) => [p.pid, p.started]))
      this.procs = parsePs(out, this.script, Date.now()).map((p) => ({ ...p, started: before.get(p.pid) ?? p.started }))
    })
  }

  /** `jobs`: [{ owner, job, t, words, text }] of everybody. */
  view(jobs) {
    if (!this.present) return null
    const left = [...jobs]
    const take = (proc) => {
      const job = matchJob(proc, left)
      if (job) left.splice(left.indexOf(job), 1)
      return { owner: job?.owner ?? null, job: job?.job ?? null, text: job?.text ?? '', since: proc.started }
    }
    const procs = [...this.procs].sort((a, b) => a.started - b.started)
    const holderProc = procs.find((p) => p.pid === this.holderPid)
    const holder = holderProc ? { ...take(holderProc), since: Math.round(this.since) } : null
    const queue = procs.filter((p) => p !== holderProc).map(take).map((j) => ({ ...j, since: Math.round(j.since) }))
    return { holder, queue }
  }
}
