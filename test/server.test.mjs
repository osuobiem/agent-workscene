import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createServer, hostAllowed } from '../lib/http.mjs'
import { Issues } from '../lib/issues.mjs'
import { matchJob, parseElapsed, parsePs } from '../lib/machine.mjs'
import { Roster, spread } from '../lib/names.mjs'
import { loadSettings } from '../lib/settings.mjs'
import { words } from '../lib/steps.mjs'
import { Tail } from '../lib/tail.mjs'
import { Workforce, issuesIn } from '../lib/workforce.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'workforce-'))
const SID = '00000000-1111-2222-3333-444444444444'

function fixture() {
  const projects = tmp()
  const sub = path.join(projects, 'my-project', SID, 'subagents')
  fs.mkdirSync(sub, { recursive: true })
  const settings = { ...loadSettings('/nowhere', {}), projectsDir: projects, projects: 'my-' }
  return { projects, sub, settings, main: path.join(projects, 'my-project', `${SID}.jsonl`) }
}

test('nothing private is in what the page gets', () => {
  const { sub, settings, main, projects } = fixture()
  const secret = 'TOPSECRETVALUE'
  const now = new Date().toISOString()
  const line = (o) => `${JSON.stringify({ timestamp: now, ...o })}\n`
  const use = (id, name, input) => line({ type: 'assistant', message: { model: 'claude-opus-5-6', content: [{ type: 'text', text: secret }, { type: 'tool_use', id, name, input }] } })
  fs.writeFileSync(path.join(sub, 'agent-abc.meta.json'), JSON.stringify({ description: 'A small job (#12)', prompt: secret, worktreePath: `/${secret}/x` }))
  fs.writeFileSync(
    path.join(sub, 'agent-abc.jsonl'),
    line({ type: 'user', cwd: `/${secret}/shop`, message: { content: `Brief ${secret}` } }) +
      use('a', 'Bash', { command: `curl -H 'x: ${secret}' https://example.com/${secret}`, description: `Send password=${secret}` }) +
      line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', content: secret }] } }) +
      use('b', 'Write', { file_path: `/${secret}/deep/notes.md`, content: secret }) +
      use('c', 'mcp__thing__x', { [secret]: secret }) +
      use('d', 'SubagentHandback', { message: `${secret} https://github.com/o/r/pull/5` }),
  )
  fs.writeFileSync(main, use('m', 'Agent', { prompt: secret, description: secret }))
  const w = new Workforce(settings, path.join(projects, 'cache'))
  w.tick()
  const snapshot = w.snapshot()
  const text = JSON.stringify(snapshot)
  assert.ok(!text.includes(secret), text)
  assert.ok(!text.includes(projects))
  assert.ok(!text.includes(SID) && !text.includes('"abc"'), 'real ids stay on the server')
  const worker = snapshot.controls[0].workers[0]
  assert.equal(worker.project, 'shop')
  assert.equal(worker.title, 'A small job')
  assert.deepEqual(worker.files, ['notes.md'])
  assert.equal(worker.pr.number, 5)
  assert.equal(worker.steps.length, 4)
  assert.equal(snapshot.counts.done, 1)
})

test('new workers and new lines turn up; old sessions and other projects do not', () => {
  const { sub, settings, projects } = fixture()
  const file = path.join(sub, 'agent-a1.jsonl')
  const line = (id) => `${JSON.stringify({ type: 'assistant', timestamp: new Date().toISOString(), message: { content: [{ type: 'tool_use', id, name: 'Read', input: {} }] } })}\n`
  fs.writeFileSync(path.join(sub, 'agent-a1.meta.json'), '{"description":"One"}')
  fs.writeFileSync(file, line('1'))
  const other = path.join(projects, 'else', SID, 'subagents')
  fs.mkdirSync(other, { recursive: true })
  fs.writeFileSync(path.join(other, 'agent-zz.meta.json'), '{"description":"Not ours"}')
  fs.writeFileSync(path.join(other, 'agent-zz.jsonl'), line('9'))
  const w = new Workforce(settings, projects)
  const now = Date.now()
  w.tick(now)
  fs.appendFileSync(file, line('2') + line('3').slice(0, 20))
  fs.writeFileSync(path.join(sub, 'agent-old.meta.json'), '{"description":"Old"}')
  fs.writeFileSync(path.join(sub, 'agent-old.jsonl'), line('1'))
  fs.utimesSync(path.join(sub, 'agent-old.jsonl'), 1000, 1000)
  w.tick(now + 5000)
  const { workers } = w.snapshot().controls[0]
  assert.deepEqual(workers.map((x) => [x.title, x.stepCount]), [['One', 2]])
})

test('the follower: split lines, a cut file, the end only', () => {
  const file = path.join(tmp(), 'x.jsonl')
  const got = []
  const t = new Tail(file)
  const pump = () => t.pump(fs.statSync(file).size, (l) => got.push(l))
  fs.writeFileSync(file, 'one\ntw')
  pump()
  fs.appendFileSync(file, 'o é\nthree\n')
  pump()
  assert.deepEqual(got, ['one', 'two é', 'three'])
  fs.writeFileSync(file, 'new\n')
  assert.equal(pump().restarted, true)
  pump()
  assert.equal(got.at(-1), 'new')
  fs.writeFileSync(file, `${'a'.repeat(50)}\nlast\n`)
  const end = []
  new Tail(file, { fromEnd: 10 }).pump(56, (l) => end.push(l))
  assert.deepEqual(end, ['last'])
})

test('names and colours depend on the ids, not on who is asked for first', () => {
  const ids = Array.from({ length: 40 }, (_, i) => `worker-${i}`)
  const one = new Roster(['a', 'b', 'c', 'd', 'e'])
  const two = new Roster(['a', 'b', 'c', 'd', 'e'])
  ids.forEach((id, i) => one.add(id, i))
  ids.map((id, i) => [id, i]).reverse().forEach(([id, i]) => two.add(id, i))
  const first = ids.map((id) => one.get(id))
  assert.deepEqual([...ids].reverse().map((id) => two.get(id)).reverse(), first)
  one.add('newcomer', 99)
  assert.deepEqual(ids.map((id) => one.get(id)), first)
  const near = [...spread(ids, 12, 9).values()]
  for (let i = 0; i < 30; i++) assert.equal(new Set(near.slice(i, i + 10)).size, 10)
})

test('a job whose process is gone is forgotten, one still called for is not', () => {
  const { settings, projects } = fixture()
  const w = new Workforce(settings, projects)
  const jobs = new Map([['gone', { t: 1 }], ['called', { t: 1 }], ['runs', { t: 1 }]])
  w.sessions.set('s', { workers: new Map([['a', { rec: { jobs, pending: new Map([['called', {}]]) } }]]) })
  const machine = { holder: { job: 'runs' }, queue: [] }
  w.forgetJobs(machine, 1000)
  w.forgetJobs(machine, 100_000)
  assert.deepEqual([...jobs.keys()], ['called', 'runs'])
})

test('issue numbers in a description', () => {
  assert.deepEqual(issuesIn('x (#31, #32)'), [31, 32])
  assert.deepEqual(issuesIn('x (#21-#23)'), [21, 22, 23])
  assert.deepEqual(issuesIn(undefined), [])
})

test('the shared machine is matched from ps', () => {
  assert.equal(parseElapsed('01:02:03'), 3723000)
  const ps = [
    ' 10 01:00 bash /x/heavy.sh bash -c pnpm lint; pnpm typecheck',
    ' 11 00:30 bash /x/heavy.sh env -u NODE_ENV pnpm build',
    ' 12 00:30 /bin/zsh -c eval bash /x/heavy.sh pnpm build',
    ' 13 00:30 cat /x/heavy.sh',
  ].join('\n')
  const now = 10_000_000
  const procs = parsePs(ps, '/x/heavy.sh', now)
  assert.deepEqual(procs.map((p) => p.pid), [10, 11])
  const jobs = [
    { owner: 'a', t: now - 61_000, words: words("bash -c 'pnpm lint; pnpm typecheck' > x.log") },
    { owner: 'b', t: now - 31_000, words: words('env -u NODE_ENV pnpm build > y.log') },
  ]
  assert.equal(matchJob(procs[0], jobs).owner, 'a')
  assert.equal(matchJob(procs[1], jobs).owner, 'b')
  assert.equal(matchJob({ started: now, words: ['something', 'else'] }, jobs), null)
})

test('gh is asked rarely and not again after a failure', () => {
  let asked = 0
  const issues = new Issues({ ghPerHour: 2 }, tmp(), (_c, _a, _o, done) => {
    asked++
    done(null, JSON.stringify({ title: `Title ${asked}`, state: 'OPEN' }))
  })
  issues.get('o/r', 1)
  assert.equal(issues.get('o/r', 1).title, 'Title 1')
  for (const n of [2, 3, 4]) issues.get('o/r', n)
  assert.equal(asked, 2)
  const off = new Issues({ ghPerHour: 0 }, tmp(), () => assert.fail('gh was called'))
  assert.deepEqual(off.get('o/r', 7), { number: 7, title: '', url: 'https://github.com/o/r/issues/7' })
  const failing = new Issues({ ghPerHour: 9 }, tmp(), (_c, _a, _o, done) => (asked++, done(new Error('no'))))
  asked = 0
  for (const n of [1, 2, 3]) assert.equal(failing.get('o/r', n).title, '')
  assert.equal(asked, 1)
})

test('only this computer, only GET, only our files', async () => {
  assert.ok(hostAllowed('localhost:4777', 4777))
  assert.ok(hostAllowed('127.0.0.1:4777', 4777))
  for (const bad of ['evil.example:4777', 'localhost', 'localhost:80', 'localhost.evil.example:4777', '', undefined]) assert.ok(!hostAllowed(bad, 4777), String(bad))

  const publicDir = path.join(import.meta.dirname, '..', 'public')
  const joined = []
  const server = createServer({ publicDir, stream: { join: (r) => joined.push(r), leave() {} }, port: 0 })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const { port, address } = server.address()
  assert.equal(address, '127.0.0.1')
  const ask = (p, { method = 'GET', headers = {} } = {}) =>
    new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port, path: p, method, headers: { host: `localhost:${port}`, ...headers } }, (res) => {
        resolve(res)
        res.on('error', () => {})
        if (p !== '/events') res.resume()
        else res.destroy()
      })
      req.on('error', reject)
      req.end()
    })
  const page = await ask('/')
  assert.equal(page.statusCode, 200)
  assert.match(page.headers['content-security-policy'], /default-src 'none'/)
  assert.ok(!/unsafe|https?:/.test(page.headers['content-security-policy']))
  assert.equal(page.headers['access-control-allow-origin'], undefined)
  assert.equal((await ask('/', { headers: { host: 'evil.example' } })).statusCode, 403)
  assert.equal((await ask('/events', { headers: { host: 'evil.example' } })).statusCode, 403)
  assert.equal((await ask('/events', { headers: { 'sec-fetch-site': 'cross-site' } })).statusCode, 403)
  assert.equal((await ask('/', { method: 'POST' })).statusCode, 405)
  for (const p of ['/../server.mjs', '/server.mjs', '/%2e%2e/server.mjs', '/config.json']) assert.equal((await ask(p)).statusCode, 404)
  assert.equal((await ask('/events')).headers['content-type'], 'text/event-stream; charset=utf-8')
  assert.equal(joined.length, 1)
  server.closeAllConnections()
  server.close()
})
