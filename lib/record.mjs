// What we remember of one transcript. Fed line by line; keeps only safe facts and a few ids.
import { branchName, clean, prLink } from './redact.mjs'
import { describeStep } from './steps.mjs'

const RECENT = 10

export function newRecord() {
  return {
    started: 0, // first line
    last: 0, // last line of any kind that shows life
    model: '',
    stepCount: 0,
    recent: [], // the last steps, newest last
    pending: new Map(), // tool call id -> step, not answered yet
    jobs: new Map(), // tool call id -> { words, t, bg, text }: calls to the shared machine
    background: new Map(), // tool call id -> { id, t, tool, kind, text }, still running in the background
    seen: new Set(), // ids of the last calls, against repeats
    files: new Map(), // base name -> times
    branch: '',
    cwd: '', // where it works; to find the project, never sent
    title: '', // the session's name, for a session's own file
    issues: [], // the first it read, for tasks whose title names none
    pr: null,
    prAt: 0,
    handedInAt: 0,
    turnEnded: false,
  }
}

const textOf = (content) =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map((b) => (typeof b?.text === 'string' ? b.text : '')).join('\n')
      : ''

/** Cheap look at a raw line: is it worth parsing? */
export function worthParsing(line) {
  if (line.startsWith('{"type":"api-') || line.startsWith('{"type":"data-flow')) return false
  return (
    line.includes('"type":"assistant"') ||
    line.includes('"tool_result"') ||
    line.includes('task-notification') ||
    line.startsWith('{"type":"custom-title"') ||
    line.includes('"type":"user"')
  )
}

/** A job that ran in the background has ended. */
function jobsEnded(rec, text) {
  for (const m of text.matchAll(/<tool-use-id>([\w-]+)<\/tool-use-id>/g)) {
    rec.jobs.delete(m[1])
    rec.background.delete(m[1])
  }
}

export function applyLine(rec, line, settings) {
  if (!worthParsing(line)) return
  let o
  try {
    o = JSON.parse(line)
  } catch {
    return
  }
  if (!o || typeof o !== 'object') return
  if (o.type === 'custom-title') {
    rec.title = clean(o.customTitle, 80)
    return
  }
  const t = Date.parse(o.timestamp)
  if (!Number.isFinite(t)) return

  if (o.type === 'attachment') {
    const a = o.attachment
    if (a?.commandMode === 'task-notification' && typeof a.prompt === 'string') {
      jobsEnded(rec, a.prompt)
      rec.last = Math.max(rec.last, t)
      rec.turnEnded = false
    }
    return
  }
  if (o.type !== 'assistant' && o.type !== 'user') return
  if (o.isMeta === true) return // written by Claude Code itself: no sign of life
  if (!rec.started || t < rec.started) rec.started = t
  rec.last = Math.max(rec.last, t)
  if (typeof o.cwd === 'string') rec.cwd = o.cwd
  const content = o.message?.content

  if (o.type === 'user') {
    const said = textOf(content)
    // What the user does beside the conversation starts no turn.
    if (/^<(?:local-command|bash)-/.test(said)) return
    if (said.startsWith('<task-notification>')) jobsEnded(rec, said)
    rec.turnEnded = false
    if (/^\[Request interrupted by user/.test(said)) {
      rec.turnEnded = true
      rec.pending.clear()
      return
    }
    if (typeof content === 'string') {
      // The brief names the branch; only that name is kept.
      if (!rec.branch) rec.branch = branchName(content.slice(0, 20000).match(/\bbranch:?\s+`([\w./-]+)`/i)?.[1])
      return
    }
    for (const b of Array.isArray(content) ? content : []) {
      if (b?.type !== 'tool_result') continue
      const step = rec.pending.get(b.tool_use_id)
      rec.pending.delete(b.tool_use_id)
      if (!step) continue
      step.end = t
      if (b.is_error === true) step.failed = true
      const text = step.makesPr || step.tool === 'Bash' ? textOf(b.content) : ''
      if (step.makesPr) {
        const pr = prLink(text)
        if (pr) {
          rec.pr = pr
          rec.prAt = t
        }
      }
      if (/^Command (?:running in|was moved to) (?:the )?background/.test(text)) rec.background.set(b.tool_use_id, { ...step, t })
      else rec.jobs.delete(b.tool_use_id)
    }
    return
  }

  if (typeof o.message?.model === 'string' && /^[\w.[\]-]{2,60}$/.test(o.message.model)) rec.model = o.message.model
  if (!rec.branch && o.gitBranch) rec.branch = branchName(o.gitBranch)
  if (o.message?.stop_reason === 'end_turn') {
    rec.turnEnded = true
    rec.pending.clear()
  }
  // The advisor answers inside the same turn: whatever comes next means it has.
  for (const [id, step] of rec.pending)
    if (step.tool === 'advisor' && t > step.t) {
      step.end = t
      rec.pending.delete(id)
    }
  for (const b of Array.isArray(content) ? content : []) {
    if ((b?.type !== 'tool_use' && b?.type !== 'server_tool_use') || typeof b.id !== 'string') continue
    if (rec.seen.has(b.id)) continue
    rec.seen.add(b.id)
    if (rec.seen.size > 400) rec.seen.delete(rec.seen.values().next().value)
    const d = describeStep(b.name, b.input, settings)
    // The advisor is often called twice in a row: one step.
    const before = rec.recent.at(-1)
    if (b.name === 'advisor' && before?.tool === 'advisor' && t - before.t < 15_000) continue
    const step = { id: b.id, t, end: 0, tool: d.tool, kind: d.kind, text: d.text, makesPr: d.makesPr === true, server: d.server === true }
    rec.turnEnded = false
    rec.stepCount++
    rec.recent.push(step)
    if (rec.recent.length > RECENT) rec.recent.shift()
    rec.pending.set(b.id, step)
    for (const f of d.files) rec.files.set(f, (rec.files.get(f) ?? 0) + 1)
    if (d.branch) rec.branch = d.branch
    if (d.issues?.length && !rec.issues.length) rec.issues = d.issues
    if (d.heavy) rec.jobs.set(b.id, { words: d.heavy, t, bg: d.bg, text: d.heavyText })
    if (d.kind === 'done') {
      rec.handedInAt = t
      if (!rec.pr) rec.pr = prLink(b.input?.message)
    } else rec.handedInAt = 0
  }
}
