// Decides what a worker is doing. Pure: a record, its meta, the machine and the time in; a state out.

export const STATES = [
  'arriving', 'reading', 'thinking', 'writing', 'testing', 'queueing',
  'machine', 'delivering', 'waiting', 'stuck', 'finished', 'gone',
]

const BY_KIND = {
  read: 'reading',
  write: 'writing',
  ship: 'writing',
  run: 'writing',
  brief: 'writing',
  test: 'testing',
  wait: 'waiting',
  ask: 'waiting',
  think: 'thinking',
  pr: 'delivering',
  done: 'delivering',
}

const MIN = 60_000

/** Finished, unless it was woken again after handing in. */
export function isFinished(rec, meta) {
  if (rec.handedInAt) return true
  if (!meta?.finished) return false
  // A turn that ends while its job still runs is marked finished too, but the job will wake it.
  if (rec.background.size > 0) return false
  return !(rec.last > (meta.mtime ?? 0) + 5000 && rec.recent.length > 0)
}

/** The worker's job on the shared machine: 'running', 'queued' or null. */
export function jobOf(ownerId, machine) {
  if (!machine) return null
  if (machine.holder?.owner === ownerId) return { phase: 'running', id: machine.holder.job }
  const q = machine.queue.find((j) => j.owner === ownerId)
  return q ? { phase: 'queued', id: q.job } : null
}

export function decideState(rec, meta, machine, now, settings, ownerId = '') {
  const last = rec.recent.at(-1)
  const quiet = now - rec.last
  const pending = [...rec.pending.values()].at(-1)

  if (isFinished(rec, meta)) return { state: 'finished', text: 'Handed in the work', at: rec.handedInAt || rec.last }

  const job = jobOf(ownerId, machine)
  if (job) {
    // A job in the background does not hold the worker: only show it there if it does nothing else.
    const idle = !pending || pending.id === job.id || pending.kind === 'wait'
    const busyElsewhere = !idle || (last && last.id !== job.id && last.kind !== 'wait' && quiet < 20_000 && !rec.turnEnded)
    if (!busyElsewhere)
      return job.phase === 'running'
        ? { state: 'machine', text: machine.holder.text || 'Uses the big machine', at: machine.holder.since }
        : { state: 'queueing', text: 'Waits in line for the big machine', at: rec.jobs.get(job.id)?.t ?? rec.last }
  }

  if (quiet > settings.silentMinutes * MIN) return { state: 'gone', text: 'Went silent without handing in', at: rec.last }
  if (rec.prAt && now - rec.prAt < 30_000) return { state: 'delivering', text: `Opened pull request #${rec.pr?.number ?? ''}`, at: rec.prAt }
  if (rec.stepCount === 0) return { state: 'arriving', text: 'Reads the brief', at: rec.started }

  if (pending) {
    if (now - pending.t > settings.stuckRunningMinutes * MIN && pending.kind !== 'ask' && !rec.jobs.has(pending.id))
      return { state: 'stuck', text: `Still at it after a long time: ${pending.text}`, at: pending.t }
    return { state: BY_KIND[pending.kind] ?? 'writing', text: pending.text, at: pending.t }
  }
  if (rec.turnEnded || (rec.background.size > 0 && quiet > 60_000 && quiet < settings.stuckMinutes * MIN))
    return {
      state: 'waiting',
      text: rec.background.size ? 'Waits for a job in the background' : 'Waits for an answer',
      at: rec.last,
    }
  if (quiet > settings.stuckMinutes * MIN)
    return { state: 'stuck', text: `No step for a while. Last: ${last?.text ?? 'none'}`, at: rec.last }
  // The answer is in and the next step is not written yet: it thinks. Keep the last pose for a moment.
  if (last && now - (last.end || last.t) < 4000) return { state: BY_KIND[last.kind] ?? 'writing', text: last.text, at: last.t }
  return { state: 'thinking', text: 'Thinks about the next step', at: rec.last }
}

const REST = 10 * MIN

/** A session without workers of its own. It hands nothing in: its work is done when you leave its answer alone. */
export function decideSession(rec, machine, now, settings, ownerId) {
  const quiet = now - rec.last
  const rest = rec.background.size ? settings.silentMinutes * MIN : REST
  if (rec.turnEnded && quiet > rest) return { state: 'finished', text: 'Rests until you write again', at: rec.last + rest }
  if (!rec.stepCount && quiet < settings.stuckMinutes * MIN && !rec.turnEnded) return { state: 'thinking', text: 'Thinks about your words', at: rec.last }
  if (!rec.stepCount && rec.turnEnded) return { state: 'waiting', text: 'Waits for you', at: rec.last }
  const s = decideState(rec, null, machine, now, settings, ownerId)
  if (s.state === 'gone') return { ...s, text: 'Went silent in the middle of its work' }
  if (s.state === 'waiting' && rec.turnEnded && !rec.background.size) return { ...s, text: 'Waits for you' }
  return s
}

/** A mission control: busy, idle or asleep. */
export function decideBoss(rec, machine, now, ownerId, liveWorkers) {
  const job = jobOf(ownerId, machine)
  const pending = [...rec.pending.values()].at(-1)
  const quiet = now - rec.last
  if (job?.phase === 'running' && (!pending || pending.id === job.id || pending.kind === 'wait'))
    return { state: 'machine', text: machine.holder.text || 'Uses the big machine' }
  if (pending && quiet < 60 * MIN) return { state: BY_KIND[pending.kind] ?? 'writing', text: pending.text }
  if (!rec.turnEnded && quiet < 3 * MIN) return { state: 'thinking', text: 'Thinks about the next step' }
  if (job?.phase === 'queued') return { state: 'waiting', text: 'Has a job in line for the big machine' }
  // Its turn has ended, but not its work
  const out = [...rec.background.values()].filter((s) => !s.server && now - s.t < 60 * MIN)
  const at = out.findLast((s) => s.kind !== 'wait') ?? out.at(-1)
  if (at) return { state: at.kind === 'wait' ? 'waiting' : 'testing', text: `In the background: ${at.text}${out.length > 1 ? ` (and ${out.length - 1} more)` : ''}` }
  if (liveWorkers > 0) return { state: 'waiting', text: 'Keeps an eye on the workers' }
  return quiet < 30 * MIN ? { state: 'waiting', text: 'Waits for you' } : { state: 'asleep', text: 'Dozes off' }
}
