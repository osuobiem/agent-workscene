// Settings: defaults, then config.json in the user's own folder, then environment variables.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DEFAULTS = {
  port: 4777,
  projectsDir: '', // '' = where Claude Code keeps its sessions
  projects: '', // '' = all; else parts of folder names, with commas between them
  activeHours: 24, // sessions and workers silent for longer are not shown
  heavyScript: '', // a lock script for one shared machine; '' = any long command is work at the machine
  heavyLock: '', // '' = .heavy.lock beside the script
  repo: '', // owner/name for issue links where a project has no GitHub remote
  ghPerHour: 0, // issue titles to ask GitHub for through gh in an hour; 0 = never, and nothing leaves the computer
  stuckMinutes: 8, // no step for this long, with nothing running
  stuckRunningMinutes: 15, // one command running for this long
  silentMinutes: 60, // after this the worker is taken to be gone
}

const ENV = {
  port: 'AGENT_WORKSCENE_PORT',
  projectsDir: 'AGENT_WORKSCENE_PROJECTS_DIR',
  projects: 'AGENT_WORKSCENE_PROJECTS',
  activeHours: 'AGENT_WORKSCENE_ACTIVE_HOURS',
  heavyScript: 'AGENT_WORKSCENE_HEAVY_SCRIPT',
  heavyLock: 'AGENT_WORKSCENE_HEAVY_LOCK',
  repo: 'AGENT_WORKSCENE_REPO',
  ghPerHour: 'AGENT_WORKSCENE_GH_PER_HOUR',
  stuckMinutes: 'AGENT_WORKSCENE_STUCK_MINUTES',
  stuckRunningMinutes: 'AGENT_WORKSCENE_STUCK_RUNNING_MINUTES',
  silentMinutes: 'AGENT_WORKSCENE_SILENT_MINUTES',
}

/** The user's own folder for config.json and the saved issue titles. */
export const userDir = (env = process.env, home = os.homedir()) => env.AGENT_WORKSCENE_DIR || path.join(home, '.agent-workscene')

export function loadSettings(dir, env = process.env, home = os.homedir()) {
  let file = {}
  try {
    file = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')) ?? {}
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`config.json was not used: ${error.message}`)
  }
  const out = { ...DEFAULTS }
  for (const key of Object.keys(DEFAULTS)) {
    const value = env[ENV[key]] ?? file[key]
    if (value === undefined) continue
    if (typeof DEFAULTS[key] === 'number') {
      const n = Number(value)
      if (Number.isFinite(n) && n >= 0) out[key] = n
    } else out[key] = String(value)
  }
  if (!out.projectsDir) out.projectsDir = path.join(env.CLAUDE_CONFIG_DIR || path.join(home, '.claude'), 'projects')
  if (out.heavyScript && !out.heavyLock)
    out.heavyLock = path.join(path.dirname(out.heavyScript), '.heavy.lock')
  return out
}
