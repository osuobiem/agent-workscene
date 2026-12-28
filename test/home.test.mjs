// Somebody else's computer: an invented home folder, with everything in its usual place.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { githubRepo, Projects, wanted } from '../lib/projects.mjs'
import { loadSettings, userDir } from '../lib/settings.mjs'
import { Workforce } from '../lib/workforce.mjs'

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

function home() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ada-lovelace-'))
  const claude = path.join(root, '.claude', 'projects')
  const project = (name, remote) => {
    const dir = path.join(root, 'code', name)
    fs.mkdirSync(dir, { recursive: true })
    if (remote !== undefined) write(path.join(dir, '.git', 'config'), `[core]\n\tbare = false\n${remote && `[remote "origin"]\n\turl = ${remote}\n`}`)
    return dir
  }
  const steps = (cwd, name = 'Read', input = {}, end = false) => {
    const line = (o) => `${JSON.stringify({ timestamp: new Date().toISOString(), cwd, ...o })}\n`
    return (
      line({ type: 'user', message: { content: 'PRIVATE WORDS' } }) +
      line({ type: 'assistant', message: { model: 'claude-opus-5-6', content: [{ type: 'tool_use', id: 't1', name, input }] } }) +
      (end ? line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } }) + line({ type: 'assistant', message: { stop_reason: 'end_turn', content: [] } }) : '')
    )
  }
  const folder = (cwd) => path.join(claude, cwd.replace(/[^a-zA-Z0-9]/g, '-'))
  const open = (env = {}) => {
    const dir = userDir({}, root)
    const w = new Workforce({ ...loadSettings(dir, env, root), ghPerHour: 0 }, dir)
    w.projects = new Projects(root)
    return w
  }
  return { root, claude, project, steps, folder, open }
}

test('all projects are found, each with its own repository, and nothing private is sent', () => {
  const h = home()
  const shop = h.project('shop', 'https://ada:hunter2@github.com/ada/shop.git')
  const blog = h.project('blog', 'git@github.com:ada/blog.git')
  write(path.join(h.folder(shop), `${id(1)}.jsonl`), JSON.stringify({ type: 'custom-title', customTitle: 'Fix the till (#7)' }) + '\n' + h.steps(shop))
  write(path.join(h.folder(blog), `${id(2)}.jsonl`), h.steps(blog, 'Bash', { command: 'npm test' }, true))
  write(path.join(h.folder(h.root), `${id(3)}.jsonl`), h.steps(h.root))
  const w = h.open()
  w.tick()
  const s = w.snapshot()
  assert.equal(s.notice, '')
  assert.deepEqual(s.controls.map((c) => [c.id, c.owner, c.workers.length]), [['floor', null, 3]])
  const by = Object.fromEntries(s.controls[0].workers.map((x) => [x.project, x]))
  assert.deepEqual(Object.keys(by).sort(), ['Home folder', 'blog', 'shop'])
  assert.equal(by.shop.title, 'Fix the till')
  assert.equal(by.shop.issues[0].url, 'https://github.com/ada/shop/issues/7')
  assert.equal(by.shop.state, 'reading')
  assert.equal(by.blog.title, 'Works in blog')
  assert.equal(by.blog.now, 'Waits for you')
  const text = JSON.stringify(s)
  for (const secret of ['PRIVATE', 'hunter2', h.root, path.basename(h.root), id(1)]) assert.ok(!text.includes(secret), secret)
  assert.deepEqual(fs.readdirSync(h.root).sort(), ['.claude', 'code'], 'nothing is written')
})

test('a session that takes on a worker leads a room of its own, as the same person', () => {
  const h = home()
  const shop = h.project('shop', '')
  const main = path.join(h.folder(shop), id(1))
  write(`${main}.jsonl`, h.steps(shop))
  const w = h.open()
  const now = Date.now()
  w.tick(now)
  const before = w.snapshot().controls[0].workers[0].id
  write(path.join(main, 'subagents', 'agent-a1.meta.json'), '{"description":"Count the coins"}')
  write(path.join(main, 'subagents', 'agent-a1.jsonl'), h.steps(shop))
  w.tick(now + 5000)
  const { controls } = w.snapshot()
  assert.deepEqual(controls.map((c) => [c.owner, c.workers.map((x) => x.title)]), [[before, ['Count the coins']]])
  assert.equal(controls[0].workers[0].project, 'shop')
})

test('a session that moved to another folder is followed there', () => {
  const h = home()
  const [a, b] = [h.project('one', ''), h.project('two', '')]
  const old = path.join(h.folder(a), `${id(1)}.jsonl`)
  write(old, h.steps(a))
  fs.utimesSync(old, Date.now() / 1000 - 600, Date.now() / 1000 - 600)
  write(path.join(h.folder(b), `${id(1)}.jsonl`), h.steps(b))
  const w = h.open()
  w.tick()
  w.tick()
  assert.deepEqual(w.snapshot().controls[0].workers.map((x) => x.project), ['two'])
})

test('a session silent for a day is not shown, however new its file; a new message brings it back', () => {
  const h = home()
  const shop = h.project('shop', '')
  const main = path.join(h.folder(shop), id(1))
  const old = (text) => text.replace(/"timestamp":"[^"]*"/g, `"timestamp":"${new Date(Date.now() - 25 * 3_600_000).toISOString()}"`)
  write(`${main}.jsonl`, old(h.steps(shop, 'Read', {}, true)))
  write(path.join(main, 'subagents', 'agent-a1.meta.json'), '{"description":"Count the coins"}')
  write(path.join(main, 'subagents', 'agent-a1.jsonl'), old(h.steps(shop, 'SubagentHandback')))
  const other = path.join(h.folder(shop), `${id(2)}.jsonl`)
  write(other, old(h.steps(shop, 'Read', {}, true)))
  const w = h.open()
  w.tick()
  assert.deepEqual([w.snapshot().controls, w.snapshot().notice], [[], 'nobody'])
  // Claude Code writes something of its own: still nobody
  fs.appendFileSync(other, `${JSON.stringify({ type: 'user', isMeta: true, timestamp: new Date().toISOString(), message: { content: 'note' } })}\n`)
  w.tick()
  assert.deepEqual(w.snapshot().controls, [])
  // The user writes again: the session is back, without its worker of the day before
  fs.appendFileSync(`${main}.jsonl`, h.steps(shop))
  w.tick()
  assert.deepEqual(w.snapshot().controls.map((c) => [c.id, c.workers.length]), [['floor', 1]])
  // It takes on somebody new
  write(path.join(main, 'subagents', 'agent-a2.meta.json'), '{"description":"Polish the till"}')
  write(path.join(main, 'subagents', 'agent-a2.jsonl'), h.steps(shop))
  w.tick(Date.now() + 5000)
  assert.deepEqual(w.snapshot().controls.map((c) => c.workers.map((x) => x.title)), [['Polish the till']])
})

test('why there is nobody', () => {
  const h = home()
  const notice = () => {
    const w = h.open()
    w.tick()
    return w.snapshot().notice
  }
  assert.equal(notice(), 'folder')
  fs.mkdirSync(h.claude, { recursive: true })
  assert.equal(notice(), 'nobody')
  write(path.join(h.claude, '-x', `${id(1)}.jsonl`), '{"kind":"something new"}\n'.repeat(2000))
  assert.equal(notice(), 'format')
})

test('settings: the usual places, a file, the environment', () => {
  const h = home()
  assert.equal(loadSettings(userDir({}, h.root), {}, h.root).projectsDir, h.claude)
  assert.equal(loadSettings('/nowhere', {}, h.root).ghPerHour, 0, 'nothing leaves the computer unasked')
  assert.equal(loadSettings('/nowhere', { CLAUDE_CONFIG_DIR: '/c' }, h.root).projectsDir, path.join('/c', 'projects'))
  write(path.join(h.root, '.agent-workscene', 'config.json'), '{"projects":"shop","port":5000}')
  const s = loadSettings(userDir({}, h.root), { AGENT_WORKSCENE_PORT: '6000' }, h.root)
  assert.deepEqual([s.projects, s.port], ['shop', 6000])
  const only = wanted('My Shop, blog')
  assert.deepEqual(['-Users-ada-my-shop', '-Users-ada-Blog', '-Users-ada-else'].map(only), [true, true, false])
  assert.ok(wanted('')('anything'))
})

test('the repository of a project, also from a worktree', () => {
  for (const url of ['https://github.com/a/b.git', 'git@github.com:a/b.git', 'ssh://git@github.com:22/a/b', 'https://u:secret@github.com/a/b/', 'git@github.com-work:a/b.git']) assert.equal(githubRepo(url), 'a/b', url)
  for (const url of ['https://gitlab.com/a/b', 'https://notgithub.com/a/b', 'https://github.com.evil.example/a/b', '']) assert.equal(githubRepo(url), '', url)
  const h = home()
  const dir = h.project('shop')
  const git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=x', '-c', 'user.email=x@example.com', ...args], { stdio: 'ignore' })
  git('init')
  git('remote', 'add', 'origin', 'git@github.com:a/b.git')
  git('commit', '--allow-empty', '-m', 'x')
  git('worktree', 'add', path.join(dir, '.trees', 'fix'))
  const p = new Projects(h.root).of(path.join(dir, '.trees', 'fix'))
  assert.deepEqual([p.name, p.repo], ['shop', 'a/b'])
})
