import assert from 'node:assert/strict'
import test from 'node:test'
import { applyLine, newRecord } from '../lib/record.mjs'
import { openMachine } from '../lib/machine.mjs'
import { decideBoss, decideSession, decideState } from '../lib/state.mjs'

const T0 = Date.parse('2030-01-01T10:00:00Z')
const settings = { heavyScript: '/x/heavy.sh', stuckMinutes: 8, stuckRunningMinutes: 15, silentMinutes: 60 }
const S = 1000
const M = 60_000
let n = 0

const at = (ms) => new Date(T0 + ms).toISOString()
const call = (ms, name, input, id = `t${++n}`) => ({
  id,
  line: { type: 'assistant', timestamp: at(ms), message: { model: 'claude-opus-5-6', stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } },
})
const result = (ms, id, content = 'ok') => ({ type: 'user', timestamp: at(ms), message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } })
const say = (ms, text = 'Done') => ({ type: 'assistant', timestamp: at(ms), message: { stop_reason: 'end_turn', content: [{ type: 'text', text }] } })
const brief = { type: 'user', timestamp: at(0), message: { content: 'Do it on branch `feat-x`.' } }
const notify = (ms, id) => ({ type: 'attachment', timestamp: at(ms), attachment: { commandMode: 'task-notification', prompt: `<tool-use-id>${id}</tool-use-id>` } })

const rec = (...lines) => {
  const r = newRecord()
  for (const l of [brief, ...lines]) applyLine(r, JSON.stringify(l), settings)
  return r
}
const state = (r, ms, { meta = { finished: false }, machine = null } = {}) => decideState(r, meta, machine, T0 + ms, settings, 'w').state

test('arriving, then by the kind of the running step', () => {
  assert.equal(state(rec(), 5 * S), 'arriving')
  const kinds = [
    ['Read', { file_path: '/a/b.ts' }, 'reading'],
    ['Edit', { file_path: '/a/b.ts' }, 'writing'],
    ['Bash', { command: 'pnpm test' }, 'testing'],
    ['Bash', { command: 'gh pr create' }, 'delivering'],
    ['Bash', { command: 'sleep 60' }, 'waiting'],
    ['advisor', {}, 'thinking'],
  ]
  for (const [name, input, expected] of kinds) assert.equal(state(rec(call(S, name, input).line), 3 * S), expected)
})

test('between steps it thinks; for long, it is stuck; for very long, gone', () => {
  const c = call(S, 'Read', { file_path: '/a/b.ts' })
  const r = rec(c.line, result(2 * S, c.id))
  assert.equal(state(r, 3 * S), 'reading')
  assert.equal(state(r, 30 * S), 'thinking')
  assert.equal(state(r, 10 * M), 'stuck')
  assert.equal(state(r, 90 * M), 'gone')
})

test('one command that runs for very long is stuck', () => {
  const r = rec(call(S, 'Bash', { command: 'pnpm test' }).line)
  assert.equal(state(r, 10 * M), 'testing')
  assert.equal(state(r, 20 * M), 'stuck')
})

test('the shared machine: queueing, using, and working on while the job waits', () => {
  const c = call(S, 'Bash', { command: 'bash /x/heavy.sh pnpm build', run_in_background: true })
  const r = rec(c.line, result(2 * S, c.id, 'Command running in background with ID: b1'), say(3 * S))
  const job = { owner: 'w', job: c.id, text: 'Builds the app', since: T0 }
  const queued = { holder: null, queue: [job] }
  assert.equal(state(r, 30 * M, { machine: queued }), 'queueing')
  assert.equal(state(r, 30 * M, { machine: { holder: job, queue: [] } }), 'machine')
  // The turn ended and the file says "finished", but the job will wake it.
  assert.equal(state(r, 30 * S, { meta: { finished: true, mtime: T0 + 3 * S } }), 'waiting')
  applyLine(r, JSON.stringify(call(40 * S, 'Edit', { file_path: '/a/b.ts' }).line), settings)
  assert.equal(state(r, 42 * S, { machine: queued }), 'writing')
  applyLine(r, JSON.stringify(notify(50 * S, c.id)), settings)
  assert.equal(r.jobs.size, 0)
  assert.equal(r.background.size, 0)
})

test('a command moved to the background keeps its place in the queue', () => {
  const c = call(S, 'Bash', { command: 'bash /x/heavy.sh pnpm build' })
  const r = rec(c.line, result(180 * S, c.id, 'Command was moved to the background (ID: b2) after running for 180s.'))
  assert.equal(r.jobs.size, 1)
  const d = call(S, 'Bash', { command: 'bash /x/heavy.sh pnpm build' })
  assert.equal(rec(d.line, result(9 * S, d.id, 'built')).jobs.size, 0)
})

test('finished by hand-in or meta, and awake again when resumed', () => {
  const r = rec(call(S, 'SubagentHandback', { message: 'PR https://github.com/o/r/pull/7' }).line)
  assert.equal(state(r, 5 * M), 'finished')
  assert.equal(r.pr.number, 7)
  applyLine(r, JSON.stringify(call(6 * M, 'Read', { file_path: '/a.ts' }).line), settings)
  assert.equal(state(r, 6 * M + S, { meta: { finished: true, mtime: T0 + 2 * S } }), 'reading')
  assert.equal(state(rec(say(S)), 2 * S, { meta: { finished: true, mtime: T0 + S } }), 'finished')
  assert.equal(state(rec(call(S, 'Read', {}).line, say(2 * S)), 3 * S), 'waiting')
})

test('a pull request counts when this worker created it', () => {
  const seen = call(S, 'Bash', { command: 'gh pr view 3' })
  const made = call(3 * S, 'Bash', { command: 'gh pr create --title x' })
  const r = rec(seen.line, result(2 * S, seen.id, 'https://github.com/o/r/pull/3'))
  assert.equal(r.pr, null)
  applyLine(r, JSON.stringify(made.line), settings)
  applyLine(r, JSON.stringify(result(4 * S, made.id, 'https://github.com/o/r/pull/9')), settings)
  assert.equal(r.pr.number, 9)
  assert.equal(state(r, 20 * S), 'delivering')
  assert.equal(r.branch, 'feat-x')
})

test('repeats and broken lines are ignored', () => {
  const c = call(S, 'Read', { file_path: '/a/b.ts' })
  const r = rec(c.line, c.line, { type: 'api-request-blob', message: { content: [{ type: 'tool_use', id: 'z', name: 'Read' }] } })
  for (const bad of ['{"type":"assistant"', 'null "type":"assistant"', '{"type":"assistant","timestamp":"no"}', '{"type":"assistant","timestamp":"2030-01-01T10:00:09Z","message":{"content":[null,3,{"type":"tool_use"}]}}'])
    applyLine(r, bad, settings)
  assert.equal(r.stepCount, 1)
})

test('mission control: busy, watching, asleep', () => {
  const r = rec(call(S, 'Agent', { prompt: 'x' }).line)
  assert.equal(decideBoss(r, null, T0 + 2 * S, 'b', 1).text, 'Briefs a new worker')
  const q = rec(say(S))
  assert.equal(decideBoss(q, null, T0 + 2 * M, 'b', 2).state, 'waiting')
  assert.equal(decideBoss(q, null, T0 + 90 * M, 'b', 0).state, 'asleep')
})

test('a session by itself: waits for you, then rests; interrupted is not stuck', () => {
  const alone = (r, ms, machine = null) => decideSession(r, machine, T0 + ms, settings, 'w').state
  const c = call(S, 'Read', { file_path: '/a/b.ts' })
  const done = rec(c.line, result(2 * S, c.id), say(3 * S))
  assert.equal(alone(rec(c.line), 2 * S), 'reading')
  assert.equal(alone(done, 60 * S), 'waiting')
  assert.equal(alone(done, 11 * M), 'finished')
  assert.equal(alone(rec(), 5 * S), 'thinking')
  assert.equal(alone(rec(say(2 * S)), 5 * S), 'waiting')
  const stop = { type: 'user', timestamp: at(4 * S), message: { content: [{ type: 'text', text: '[Request interrupted by user]' }] } }
  assert.equal(alone(rec(c.line, stop), 9 * M), 'waiting')
  const aside = { type: 'user', timestamp: at(9 * S), message: { content: '<local-command-stdout>ok</local-command-stdout>' } }
  assert.equal(alone(rec(c.line, result(2 * S, c.id), say(3 * S), aside), 60 * S), 'waiting')
  assert.equal(alone(rec(call(S, 'AskUserQuestion', {}).line), 30 * M), 'waiting')
})

test('the open machine: long commands go there, quick ones and servers do not', () => {
  const who = (r, ms) => openMachine([{ owner: 'w', rec: r }], T0 + ms, settings).holder?.owner ?? null
  const test1 = call(0, 'Bash', { command: 'npm test' })
  assert.equal(who(rec(test1.line), 2 * S), null)
  assert.equal(who(rec(test1.line), 10 * S), 'w')
  assert.equal(who(rec(test1.line, result(9 * S, test1.id)), 10 * S), null)
  assert.equal(who(rec(test1.line), 16 * M), null)
  const other = call(0, 'Bash', { command: './convert.sh' })
  assert.equal(who(rec(other.line), 10 * S), null)
  assert.equal(who(rec(other.line), 30 * S), 'w')
  assert.equal(who(rec(call(0, 'Bash', { command: 'sleep 90' }).line), 60 * S), null)
  const server = call(0, 'Bash', { command: 'npm run dev', run_in_background: true })
  const moved = (c) => [c.line, result(S, c.id, 'Command running in background with ID: b1')]
  assert.equal(who(rec(...moved(server)), 5 * M), null)
  const ci = call(0, 'Bash', { command: 'bash tools/local-ci.sh > ci.log 2>&1; tail -20 ci.log', run_in_background: true })
  assert.equal(who(rec(...moved(ci)), 5 * M), 'w')
  const build = call(0, 'Bash', { command: 'cargo build', run_in_background: true })
  assert.equal(who(rec(...moved(build)), 5 * M), 'w')
  assert.equal(who(rec(...moved(build), notify(M, build.id)), 5 * M), null)
  const two = openMachine([{ owner: 'a', rec: rec(call(5 * S, 'Bash', { command: 'go test ./...' }).line) }, { owner: 'b', rec: rec(test1.line) }], T0 + 30 * S, settings)
  assert.deepEqual([two.holder.owner, two.more], ['b', 1])
  const r = rec(test1.line)
  const machine = openMachine([{ owner: 'w', rec: r }], T0 + 10 * S, settings)
  assert.equal(state(r, 10 * S, { machine }), 'machine')
})

test('a mission control whose turn has ended still has its work in the background', () => {
  const started = (command, description) => {
    const c = call(0, 'Bash', { command, description, run_in_background: true })
    return [c, [c.line, result(S, c.id, 'Command running in background with ID: b1')]]
  }
  const boss = (r, ms, machine = null) => decideBoss(r, machine, T0 + ms, 'boss:s', 0)
  const [ci, lines] = started('bash ci.sh; tail ci.log', 'Run local CI')
  const r = rec(...lines, say(2 * S))
  assert.deepEqual(boss(r, 40 * M), { state: 'testing', text: 'In the background: Run local CI' })
  assert.equal(boss(r, 5 * M, { holder: { owner: 'boss:s', job: ci.id, text: 'Run local CI', since: T0 }, queue: [] }).state, 'machine')
  assert.equal(boss(rec(...lines, say(2 * S), notify(M, ci.id)), 5 * M).text, 'Waits for you')
  assert.equal(boss(rec(...started('gh pr checks 3 --watch')[1], say(2 * S)), 5 * M).state, 'waiting')
  assert.equal(boss(rec(...started('npm run dev')[1], say(2 * S)), 5 * M).text, 'Waits for you')
  assert.equal(boss(rec(...lines, ...started('./deploy.sh', 'Deploy it')[1], say(2 * S)), 5 * M).text, 'In the background: Deploy it (and 1 more)')
})
