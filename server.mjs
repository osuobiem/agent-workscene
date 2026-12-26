#!/usr/bin/env node
// node server.mjs — see README.md
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from './lib/http.mjs'
import { loadSettings, userDir } from './lib/settings.mjs'
import { Workforce } from './lib/workforce.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))
const dir = userDir()
const settings = loadSettings(dir)
const workforce = new Workforce(settings, dir)

const MAX_WAITING = 4 * 1024 * 1024 // bytes
const clients = new Set()
let lastSent = ''
let timer = null

function tick() {
  const now = Date.now()
  try {
    workforce.tick(now)
    const data = JSON.stringify(workforce.snapshot(now))
    if (data !== lastSent) {
      lastSent = data
      for (const res of clients) {
        // A page that no longer reads, on a sleeping computer perhaps: it connects again when it wakes
        if (res.writableLength > MAX_WAITING) res.destroy()
        else res.write(`event: state\ndata: ${data}\n\n`)
      }
    }
  } catch (error) {
    console.error(`Could not read the workforce: ${error.message}`)
  }
}

// Nobody is looking: nothing is read.
function run() {
  clearTimeout(timer)
  if (!clients.size) return
  tick()
  timer = setTimeout(run, workforce.loading ? 60 : 1000)
}

const stream = {
  join(res) {
    clients.add(res)
    if (clients.size === 1) {
      lastSent = '' // the first to look gets the state even if nothing has changed since the last one left
      run()
    } else if (lastSent) res.write(`event: state\ndata: ${lastSent}\n\n`)
  },
  leave: (res) => clients.delete(res),
}
setInterval(() => {
  for (const res of clients) res.write(': still here\n\n')
}, 20_000).unref()

const server = createServer({ publicDir: path.join(root, 'public'), stream, port: settings.port })
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${settings.port} is in use. Set AGENT_WORKSCENE_PORT to another one.` : error.message)
  process.exit(1)
})
server.listen(settings.port, '127.0.0.1', () => console.log(`Agent Workscene: http://localhost:${settings.port}`))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0))
