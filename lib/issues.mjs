// Issue titles from `gh`, kept on disk, asked for rarely, and not needed.
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { clean } from './redact.mjs'

const HOUR = 3_600_000

export class Issues {
  constructor({ ghPerHour }, dir, run = execFile) {
    this.perHour = ghPerHour
    this.dir = dir
    this.file = path.join(dir, 'issues.json')
    this.run = run
    this.asked = []
    this.failed = new Map() // key -> when: not asked again for a day
    this.retryAt = 0
    this.busy = false
    this.cache = {} // "owner/name#12" -> { title, state }
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8'))
      if (saved?.v === 2 && saved.issues && typeof saved.issues === 'object') this.cache = saved.issues
    } catch {
      /* first run */
    }
  }

  /** What we know now; asks for the rest in the background when allowed. */
  get(repo, number, now = Date.now()) {
    if (!number) return null
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return { number, title: '', url: '' }
    const known = this.cache[`${repo}#${number}`]
    if (!known) this.fetch(repo, number, now)
    return { number, title: known?.title ?? '', url: `https://github.com/${repo}/issues/${number}` }
  }

  fetch(repo, number, now) {
    const key = `${repo}#${number}`
    if (this.busy || now < this.retryAt || now - (this.failed.get(key) ?? -Infinity) < 24 * HOUR) return
    this.asked = this.asked.filter((t) => now - t < HOUR)
    if (this.asked.length >= this.perHour) return
    this.asked.push(now)
    this.busy = true
    const args = ['issue', 'view', String(number), '-R', repo, '--json', 'title,state']
    this.run('gh', args, { timeout: 15_000 }, (error, out) => {
      this.busy = false
      let data
      try {
        if (!error) data = JSON.parse(out)
      } catch {
        /* below */
      }
      if (typeof data?.title !== 'string') {
        this.failed.set(key, now)
        this.retryAt = now + HOUR / 4
        return
      }
      this.cache[key] = { title: clean(data.title, 160), state: data.state === 'CLOSED' ? 'closed' : 'open' }
      try {
        fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 })
        fs.writeFileSync(this.file, JSON.stringify({ v: 2, issues: this.cache }), { mode: 0o600 })
      } catch (e) {
        console.error(`Issue titles could not be saved: ${e.message}`)
      }
    })
  }
}
