// The only door between what a transcript says and what the page may show.

const NAMED = 'pass(?:word|wd|phrase|code)?|pwd|secret|token|api[_ -]?key|credential|otp|pin'
const SECRET = [
  /\b(?:sk|pk|rk|whsec|re|glpat|npm|ghp|gho|ghu|ghs|ghr|github_pat|hf|xox[abposr]|xai|gsk|pypi|dop_v1|sntrys|shp(?:at|ca|pa|ss))[-_][A-Za-z0-9_-]{8,}/i,
  /\b(?:AKIA|ASIA)[0-9A-Z]{12,}/,
  /\bAIza[\w-]{20,}/,
  /\bya29\.[\w-]{8,}/,
  /\bSG\.[\w-]{8,}/,
  /\beyJ[\w-]{8,}/, // a JWT
  /-----BEGIN/,
  /\b(?:bearer|basic)\s+[\w.~+/=-]{8,}/i,
  new RegExp(`(?:${NAMED}|authorization|cookie)s?["']?\\s*(?:[:=]|\\bis\\b)\\s*\\S`, 'i'),
  // "password hunter2", "PIN to 4821": the word itself, and then something with a digit in it
  new RegExp(`\\b(?:${NAMED})s?["']?\\s+(?:(?:to|as|of)\\s+)?["']?(?=[^\\s\\d]*\\d)\\S{4,}`, 'i'),
  /\b[A-Z][A-Z0-9_]{2,}=\S/, // an environment value
  /:\/\/[^\s/@:]+:[^\s/@]+@/, // a URL with a password
  /\s-u\s+\S+:\S/, // the same for curl
  /[\w.+-]+@[\w-]+\.[a-z]/i, // an e-mail address
  /[\w.+-]@(?!(?:latest|next|beta|alpha|canary|rc)\b)[a-z]/i, // a user on a computer, but not a package's version
  /\b(?!127\.0\.0\.1\b|0\.0\.0\.0\b)(?:\d{1,3}\.){3}\d{1,3}\b/, // a computer's address
  /(?:\d[ -]?){12}\d/, // a card or an account
  /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3}/, // an IBAN
  /\+\d[\d ()/-]{7,}\d/, // a telephone number
  /\b(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{12,}\b/i,
  /[A-Za-z0-9+/]{8,}={1,2}(?![\w=])/, // base64
]

/** Long unbroken runs that mix letters and digits, or jump between large and small letters, look like keys. */
function hasLongRandomRun(text) {
  for (const run of text.match(/[A-Za-z0-9+/=_-]{16,}/g) ?? []) {
    if (run.length >= 20 && /^[0-9a-f-]+$/i.test(run) && /\d/.test(run)) return true
    // Words joined by - _ or / are names of things; look at the pieces.
    for (const piece of run.split(/[-_/]/)) {
      if (piece.length < 16) continue
      if (/\d/.test(piece) && /[A-Za-z]/.test(piece)) return true
      const jumps = (piece.match(/[a-z](?=[A-Z])|[A-Z](?=[a-z])/g) ?? []).length
      if (jumps > piece.length * 0.4) return true
    }
  }
  return false
}

const MAX_JUDGED = 2000 // nobody describes a step in more; and long texts take long to judge

export function looksSecret(text) {
  if (text.length > MAX_JUDGED) return true
  // As it reads: without signs nobody sees, and with wide letters made plain
  const seen = text.normalize('NFKC').replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
  return SECRET.some((re) => re.test(seen)) || hasLongRandomRun(seen)
}

/** A path becomes its last name; a home folder, which is called after its owner, loses even that. */
function cutPath(word) {
  if (/^-(?:Users|home)-/.test(word)) return 'a project'
  const windows = /^(?:[A-Za-z]:[\\/]|\\\\)/.test(word)
  if (!windows && !word.includes('/')) return /^~\w/.test(word) ? 'the home folder' : word
  const parts = word.split(windows ? /[\\/]+/ : /\/+/).filter(Boolean)
  if (/^(?:Users|home)$/i.test(parts.at(-2) ?? '')) return 'the home folder'
  const long = windows || parts.length > 2 || (parts.length === 2 && /^(?:~|\.{0,2}\/)/.test(word))
  return long ? (parts.at(-1) ?? '') : word
}

/** One plain line, paths cut to their last name, at most `max` characters; '' if it may hold a secret. */
export function clean(text, max = 120) {
  if (typeof text !== 'string' || !text) return ''
  // Judge the whole text before cutting it, so half a key cannot slip through.
  if (looksSecret(text)) return ''
  const line = text
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\bfile:\/\/\S*/gi, 'a file')
    .replace(/\b[a-z][a-z0-9+.-]{1,15}:\/\/\S*/gi, 'a web address')
    .replace(/[^\s'"`()<>,;=|]+/g, cutPath)
    .replace(/\s+/g, ' ')
    .trim()
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line
}

/** The base name of a path if it is shaped like a file name, else ''. */
export function baseName(p) {
  if (typeof p !== 'string') return ''
  const base = p.trim().split(/[\\/]/).pop()
  if (!/^[\w.@()[\]+-]{1,64}$/.test(base) || !/\.[A-Za-z]\w{0,9}$/.test(base)) return ''
  return looksSecret(base) ? '' : base
}

export function branchName(b) {
  if (typeof b !== 'string' || !/^[A-Za-z0-9][\w./-]{1,79}$/.test(b)) return ''
  if (['HEAD', 'main', 'master', 'origin', 'origin/main'].includes(b)) return ''
  return looksSecret(b) ? '' : b
}

const PR_URL = /https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d{1,7})/
export function prLink(text) {
  const m = typeof text === 'string' && text.match(PR_URL)
  return m ? { number: Number(m[2]), url: m[0] } : null
}
