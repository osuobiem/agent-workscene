// Follows a growing file: each call reads only the bytes added since the last one.
import fs from 'node:fs'

const CHUNK = 256 * 1024
const MAX_LINE = 6 * 1024 * 1024 // longer lines (pictures, mostly) are skipped unread
const buffer = Buffer.allocUnsafe(CHUNK) // shared: reads are synchronous

export class Tail {
  /** `fromEnd`: start at most this many bytes before the end, at the next full line. */
  constructor(file, { fromEnd = Infinity } = {}) {
    this.file = file
    this.fromEnd = fromEnd
    this.offset = -1
    this.reset()
  }

  reset() {
    this.parts = []
    this.partBytes = 0
    this.skipping = false
  }

  /** Reads up to `budget` bytes. Returns { read, more, restarted }. */
  pump(size, onLine, budget = Infinity) {
    let restarted = false
    if (this.offset < 0) {
      this.offset = Math.max(0, size - this.fromEnd)
      this.skipping = this.offset > 0
    } else if (size < this.offset) {
      // Replaced or cut: begin again.
      this.offset = Math.max(0, size - this.fromEnd)
      this.reset()
      this.skipping = this.offset > 0
      restarted = true
    }
    if (size === this.offset) return { read: 0, more: false, restarted }
    if (restarted) return { read: 0, more: true, restarted }
    let read = 0
    let fd
    try {
      fd = fs.openSync(this.file, 'r')
    } catch {
      return { read, more: false, restarted }
    }
    try {
      while (this.offset < size && read < budget) {
        const n = fs.readSync(fd, buffer, 0, Math.min(CHUNK, size - this.offset), this.offset)
        if (n <= 0) break
        this.offset += n
        read += n
        let from = 0
        for (;;) {
          const nl = buffer.indexOf(10, from)
          if (nl < 0 || nl >= n) break
          if (this.skipping) this.skipping = false
          else if (this.partBytes) {
            this.parts.push(Buffer.from(buffer.subarray(from, nl)))
            onLine(Buffer.concat(this.parts).toString('utf8'))
          } else if (nl > from) onLine(buffer.toString('utf8', from, nl))
          this.parts = []
          this.partBytes = 0
          from = nl + 1
        }
        if (from < n && !this.skipping) {
          this.parts.push(Buffer.from(buffer.subarray(from, n)))
          this.partBytes += n - from
          if (this.partBytes > MAX_LINE) {
            this.reset()
            this.skipping = true
          }
        }
      }
    } finally {
      fs.closeSync(fd)
    }
    return { read, more: this.offset < size, restarted }
  }
}
