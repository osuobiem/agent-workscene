// Which project a folder belongs to: its name, and its repository on GitHub if it has one.
// Of the project itself only .git is looked at, and of that only the address of `origin`.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { clean } from './redact.mjs'

const KEEP = 10 * 60_000
const NONE = { name: '', repo: '' }

/** owner/name from a git address, without whatever stands before the host; '' if it is not GitHub. */
export function githubRepo(url) {
  const m = /(?:^|[@/])github\.com(?:-[\w.-]+)?(?::\d+)?[:/]+([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(String(url).trim())
  return m ? m[1] : ''
}

/** The address of `origin` in a git config file. */
export function originOf(config) {
  let inside = false
  for (const line of config.split('\n')) {
    if (/^\s*\[/.test(line)) inside = /^\s*\[remote "origin"\]/.test(line)
    else if (inside) {
      const m = /^\s*url\s*=\s*(\S+)/.exec(line)
      if (m) return m[1]
    }
  }
  return ''
}

const read = (file) => {
  try {
    // Only small, ordinary files: the address of a folder comes from a transcript
    const s = fs.statSync(file)
    return s.isFile() && s.size < 1_000_000 ? fs.readFileSync(file, 'utf8') : ''
  } catch {
    return ''
  }
}

/** The project's own folder and its git folder; a worktree belongs to the project it came from. */
function findGit(start) {
  for (let dir = start, i = 0; i < 24; i++) {
    const git = path.join(dir, '.git')
    const s = fs.statSync(git, { throwIfNoEntry: false })
    if (s?.isDirectory()) return { root: dir, git }
    const to = s && /^gitdir:\s*(.+)$/m.exec(read(git))?.[1]
    if (to) {
      const own = path.resolve(dir, to.trim())
      const common = read(path.join(own, 'commondir')).trim()
      const shared = common ? path.resolve(own, common) : own
      return { root: common && path.basename(shared) === '.git' ? path.dirname(shared) : dir, git: shared }
    }
    const up = path.dirname(dir)
    if (up === dir) break
    dir = up
  }
  return null
}

export class Projects {
  constructor(home = os.homedir()) {
    this.home = home
    this.known = new Map()
  }

  of(cwd, now = Date.now()) {
    if (!cwd || !path.isAbsolute(cwd)) return NONE
    const before = this.known.get(cwd)
    if (before && now - before.at < KEEP) return before
    let found = null
    try {
      found = findGit(cwd)
    } catch {
      /* not ours to read */
    }
    const root = found?.root ?? cwd
    // The home folder is called after its owner
    const name = path.resolve(root) === path.resolve(this.home) ? 'Home folder' : clean(path.basename(root), 40)
    const project = { name, repo: found ? githubRepo(originOf(read(path.join(found.git, 'config')))) : '', at: now }
    this.known.set(cwd, project)
    return project
  }
}

/** Claude Code names a project's folder after its path, with a dash for everything but letters and digits. */
const coded = (text) => text.trim().toLowerCase().replace(/[^a-z0-9]/g, '-')

/** `projects`: the setting. Says whether a folder of sessions is wanted. */
export function wanted(projects) {
  const parts = projects.split(',').map(coded).filter(Boolean)
  return (folder) => !parts.length || parts.some((p) => coded(folder).includes(p))
}
