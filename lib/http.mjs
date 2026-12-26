// The web side: a few fixed files and one event stream, for this computer only.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }

export const HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cache-Control': 'no-cache',
}

/** Only our own names for this computer: stops a web page from reaching us through its own domain. */
export function hostAllowed(host, port) {
  return typeof host === 'string' && [`127.0.0.1:${port}`, `localhost:${port}`].includes(host.toLowerCase())
}

const MAX_STREAMS = 32 // open pages at a time

/** `stream`: { join(res), leave(res) } */
export function createServer({ publicDir, stream, port }) {
  const files = new Map()
  for (const f of fs.readdirSync(publicDir)) {
    const type = TYPES[path.extname(f)]
    if (type) files.set(f === 'index.html' ? '/' : `/${f}`, { file: path.join(publicDir, f), type })
  }
  let open = 0
  return http.createServer((req, res) => {
    const end = (status, text) => {
      res.writeHead(status, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(text)
    }
    const actualPort = port || req.socket.localPort
    if (!hostAllowed(req.headers.host, actualPort)) return end(403, 'Not for this address')
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return end(405, 'GET only')
    }
    const url = (req.url ?? '/').split('?')[0]
    if (url === '/events') {
      // A page on another site cannot read this (no CORS), and is not let in to hold it open either.
      const site = req.headers['sec-fetch-site']
      if (site && site !== 'same-origin' && site !== 'none') return end(403, 'Not from another site')
      if (open >= MAX_STREAMS) return end(503, 'Too many pages are open')
      open++
      res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' })
      res.write('retry: 2000\n\n')
      stream.join(res)
      res.on('close', () => {
        open--
        stream.leave(res)
      })
      return
    }
    const found = files.get(url)
    if (!found) return end(404, 'Not found')
    fs.readFile(found.file, (error, body) => {
      if (error) return end(500, 'Could not read the file')
      res.writeHead(200, { ...HEADERS, 'Content-Type': `${found.type}; charset=utf-8` })
      res.end(body)
    })
  })
}
