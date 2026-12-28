// Turns one tool call into something safe to show: a kind, a plain sentence, base names of files.
// The command itself never leaves this module, except as word tokens kept in memory
// to recognise a job on the shared machine.
import { baseName, branchName, clean } from './redact.mjs'

const count = (names) =>
  names.length === 0
    ? ''
    : names.length === 1
      ? names[0]
      : names.length === 2
        ? `${names[0]} and ${names[1]}`
        : `${names[0]} and ${names.length - 1} more`

const uniq = (list) => [...new Set(list.filter(Boolean))]
// A word with a dot in a command is a file only with an ending we know.
const KNOWN = /\.(?:[cm]?[jt]sx?|json|md|mdx|css|html|svg|png|jpg|webp|sql|sh|ya?ml|toml|txt|csv|py|log|lock|conf|example|Dockerfile)$/i
const fileName = (p) => (KNOWN.test(p) ? baseName(p) : '')
const isScratch = (p) => /(^|\/)(?:private\/)?tmp\/|scratchpad|^\/dev\/|\$/.test(p)

// Some of the patterns here take long on long texts, so only the beginning is looked at. What makes
// commands long is nearly always a heredoc, and those are taken out first.
const MAX_READ = 40_000
const MAX_SHELL = 5000

/** Takes heredoc bodies out, so that code being written is not read as commands. */
function splitHeredocs(command) {
  const bodies = []
  const shell = command.slice(0, MAX_READ).replace(
    /<<-?\s*(['"]?)(\w+)\1([^\n]*)\n([\s\S]*?)(?:\n\s*\2(?=\s|$|\))|$)/g,
    (_, _q, _tag, rest, body) => {
      bodies.push(body.slice(0, MAX_SHELL))
      return ` <<HEREDOC${rest}\n`
    },
  )
  return { shell: shell.slice(0, MAX_SHELL), bodies }
}

function writtenFiles(shell, bodies) {
  const paths = []
  for (const m of shell.matchAll(/(?:^|[^0-9&>=-])>{1,2}\s*(?:"([^"\n]+)"|'([^'\n]+)'|([^\s"'<>|;&()]+))/g))
    paths.push(m[1] ?? m[2] ?? m[3])
  for (const m of shell.matchAll(/\bsed\s+-i\b([^\n;|&]*)/g))
    for (const t of m[1].match(/[\w./@()[\]-]+\.\w{1,5}(?=["']?(?:\s|$))/g) ?? [])
      if (!/^s[/|#]/.test(t)) paths.push(t)
  for (const body of bodies)
    if (/\bwrite(?:_text|FileSync|File)?\(|\.write\(/.test(body))
      for (const m of body.matchAll(/(['"])([\w@()[\]. /-]*\/[\w@()[\].-]+\.\w{1,5})\1/g)) paths.push(m[2])
  return uniq(paths.filter((p) => !isScratch(p)).map(fileName))
}

function readFiles(shell) {
  const paths = []
  for (const m of shell.matchAll(/\b(?:cat|head|tail|sed\s+-n|less|wc|nl)\b([^\n;|&>]*)/g))
    for (const t of m[1].match(/[\w./@()[\]$-]+\.\w{1,5}(?=["']?(?:\s|$))/g) ?? []) paths.push(t)
  return uniq(paths.filter((p) => !/\$/.test(p)).map(fileName))
}

const TEST = new RegExp(
  String.raw`\b(?:vitest|jest|pytest|phpunit|rspec|playwright\s+test|node\s+--test|(?:pnpm|npm|yarn|bun|deno)\s+(?:--filter\s+[^-\s]\S*\s+|-\S+\s+)*(?:run\s+)?test\b|(?:cargo|go|swift|dotnet|mvn|make|rake|mix|flutter|xcodebuild)\s[^\n;|&]*\btest\b|gradlew?\s[^\n;|&]*\b(?:test|check)\b)`,
)
const CHECK = /\b(?:typecheck|tsc|eslint|prettier|format:check|ruff|mypy|cargo\s+(?:clippy|check)|go\s+vet|(?:pnpm|npm|yarn|bun|turbo)\s[^\n;|&]*\b(?:lint|format))\b/
const BUILD =
  /\b(?:(?:next|vite|docker|cargo|go|swift|dotnet)\s[^\n;|&]*\bbuild\b|(?:pnpm|npm|yarn|bun|turbo)\s[^\n;|&]*\bbuild\b|cmake\s+--build|xcodebuild\b|mvn\s[^\n;|&]*\b(?:package|install)\b|gradlew?\s[^\n;|&]*\b(?:build|assemble\w*)\b)|(?:^|[\n;&|(]\s*)make(?=\s*(?:$|[\n;&|)]|-j|all\b|build\b))/

// A script that is run, not one that is read or mentioned
const SCRIPT = /(?:^|[\n;&|({]\s*|\b(?:time|nohup|exec|do|then)\s+)(?:\w+=\S*\s+)*(?:(?:ba|z)?sh\s+(?:-\w+\s+)*)?["']?(?:[^\s"';&|<>()]*\/)?([\w.-]+\.sh)\b/
// Watching GitHub at work is waiting
const WATCH = /\bgh\s+(?:run\s+watch\b|pr\s+checks\b[^\n;|&]*--watch\b)/
// Runs until it is stopped, and says nothing about work
const SERVER = /\b(?:pnpm|npm|yarn|bun)\s+(?:-\S+\s+)*(?:run\s+)?(?:dev|start|serve|watch|preview)\b|\b(?:next|astro|nuxt|vite)\s+(?:dev|preview|start)\b|\b(?:nodemon|http-server|uvicorn|gunicorn|runserver|http\.server)\b|\b(?:flask|rails|php)\s+(?:run|s|server|-S)\b|\bnode\s+(?:-\S+\s+)*\S*server\.[cm]?js\b|\btail\s+-[fF]\b|\s--watch\b/

function classifyCommand(command) {
  const { shell, bodies } = splitHeredocs(command)
  const written = writtenFiles(shell, bodies)
  const step = (kind, text) => ({ kind, text, files: written })
  const tests = uniq((shell.match(/[\w./-]+\.(?:test|spec)\.\w+/g) ?? []).map(baseName))

  if (/(?:^|[\n;&|(]\s*)gh\s+pr\s+create\b/.test(shell)) return step('pr', 'Opens a pull request')
  if (/(?:^|[\n;&|(]\s*)git\b[^\n;|&]*\spush\b/.test(shell)) return step('ship', 'Pushes the branch')
  if (/(?:^|[\n;&|(]\s*)git\b[^\n;|&]*\scommit\b/.test(shell)) return step('ship', 'Commits the work')
  if (/\bgit\b[^\n;|&]*\s(?:merge|rebase|cherry-pick)\b/.test(shell)) return step('ship', 'Brings in the latest main')
  if (WATCH.test(shell)) return step('wait', 'Waits for the checks on GitHub')
  if (TEST.test(shell)) return step('test', tests.length ? `Tests ${count(tests)}` : 'Runs the tests')
  if (CHECK.test(shell)) return step('test', 'Checks types, lint and format')
  if (BUILD.test(shell)) return step('test', 'Builds the app')
  const script = shell.match(SCRIPT)?.[1]
  if (script) return /(?:^|[-_.])(?:check|checks|ci|test|tests|e2e|build|verify)(?:[-_.]|$)/i.test(script) ? step('test', 'Runs a full check') : step('run', 'Runs a script')
  if (/\b(?:until|while|for)\b[\s\S]*\bsleep\s+\d|^\s*sleep\s+\d+\s*(?:$|;|&&)/.test(shell))
    return step('wait', 'Waits for a job to end')
  if (/\b(?:pnpm|npm|yarn|bun|pip3?|brew|composer|bundle)\s+(?:install|i|add|ci)\b/.test(shell)) return step('run', 'Installs packages')
  if (written.length) return step('write', `Edits ${count(written)}`)
  if (/\bsed\s+-i\b/.test(shell) || bodies.some((b) => /\.write\(|writeFile/.test(b)))
    return step('write', 'Edits some files')
  if (/\bplaywright\b|\bchrom(?:e|ium)\b/i.test(shell)) return step('test', 'Checks it in a browser')
  if (/\bpsql\b/.test(shell)) return step('read', 'Asks the database')
  if (/\bgh\s+issue\s+view\s+(\d+)/.test(shell))
    return step('read', `Reads issue #${shell.match(/\bgh\s+issue\s+view\s+(\d+)/)[1]}`)
  if (/(?:^|[\n;&|(]\s*)gh\s+(?:pr|run|api|issue)\b/.test(shell)) return step('read', 'Looks something up on GitHub')
  if (/\bcurl\b/.test(shell)) return step('test', 'Tries a request')
  const names = readFiles(shell)
  if (names.length) return step('read', `Reads ${count(names)}`)
  if (/\b(?:grep|rg|find)\b/.test(shell)) return step('read', 'Searches the code')
  if (/\bgit\b[^\n;|&]*\s(?:diff|log|status|show|fetch|blame)\b/.test(shell)) return step('read', 'Looks over the changes')
  if (/\b(?:cat|ls|head|tail|sed\s+-n)\b/.test(shell)) return step('read', 'Looks through the files')
  if (bodies.length || /\b(?:python3?|node)\b/.test(shell)) return step('run', 'Runs a small script')
  if (/\bdocker\b/.test(shell)) return step('run', 'Works with a container')
  return step('run', 'Runs a command')
}

function branchFrom(command) {
  const { shell } = splitHeredocs(command)
  const patterns = [
    /\bgit\b[^\n;|&]*\s(?:switch\s+(?:-\w\s+)*-c|checkout\s+(?:-q\s+)?-b)\s+["']?([\w./-]+)/,
    /\bgh\s+pr\s+create\b[^\n]*--head[ =]["']?([\w./-]+)/,
    /\bgit\b[^\n;|&]*\spush\s+(?:-\S+\s+)*origin\s+["']?(?:HEAD:)?([\w./-]+)/,
  ]
  for (const re of patterns) {
    const name = branchName(shell.match(re)?.[1])
    if (name) return name
  }
  return ''
}

/** The same, as what the machine is busy with. */
const heavyText = (args) => {
  const c = classifyCommand(args)
  return c.kind === 'test' ? c.text : /\b(?:check|ci|test)[\w-]*\.sh\b/.test(args) ? 'Runs a full check' : 'Runs a heavy job'
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const words = (s) => uniq(s.slice(0, MAX_SHELL).toLowerCase().match(/[a-z0-9_.:-]{2,}/g) ?? []).slice(0, 60)

/** What follows the shared-machine script when it is really run, not just read or mentioned. */
export function heavyArgs(command, script) {
  if (!script) return null
  const name = escapeRe(script.split('/').pop())
  const { shell } = splitHeredocs(command)
  // Run as `bash …/heavy.sh cmd`, or by itself at the start of a command. A variable path counts too.
  const m = shell.match(
    new RegExp(`(?:^|[\\n;&|({]\\s*|\\b(?:time|nohup|exec|env)\\s+)(?:(?:ba|z)?sh\\s+)?["']?[^\\s"';&|]*${name}["']?[ \\t]+([^\\s;&|][\\s\\S]*)`),
  )
  if (!m) return null
  return { words: words(m[1]), text: heavyText(m[1]) }
}

/** Issue numbers a command reads: `gh issue view 12`, or a loop over several. */
function issuesRead(command) {
  const { shell } = splitHeredocs(command)
  const found = [...shell.matchAll(/(?:^|[\n;&|(]\s*|\bdo\s+)gh\s+issue\s+view\s+(\d{1,6})\b/g)].map((m) => Number(m[1]))
  const loop = /\bfor\s+(\w+)\s+in\s+(\d{1,6}(?:\s+\d{1,6})*)\s*;?\s*do\b([\s\S]*?)\bdone\b/.exec(shell)
  if (loop && new RegExp(`\\bgh\\s+issue\\s+view\\s+["']?\\$\\{?${loop[1]}\\b`).test(loop[3])) found.push(...loop[2].trim().split(/\s+/).map(Number))
  return uniq(found).slice(0, 8)
}

const WEB = /browser|chrome|playwright/i

/** `name` and `input` of a tool_use block in, a safe step out. */
export function describeStep(name, input, settings = {}) {
  const i = input && typeof input === 'object' ? input : {}
  const file = baseName(i.file_path ?? i.notebook_path)
  const scratch = isScratch(String(i.file_path ?? ''))
  const base = { tool: clean(String(name), 40) || 'Tool', files: [], bg: i.run_in_background === true }
  switch (name) {
    case 'Bash':
    case 'PowerShell': {
      const command = typeof i.command === 'string' ? i.command : ''
      const c = classifyCommand(command)
      const issues = issuesRead(command)
      const heavy = heavyArgs(command, settings.heavyScript)
      return {
        ...base,
        ...c,
        kind: heavy && c.kind !== 'pr' ? 'test' : c.kind,
        text: clean(i.description) || heavy?.text || c.text,
        issues,
        branch: branchFrom(command),
        makesPr: c.kind === 'pr',
        server: !WATCH.test(command) && SERVER.test(splitHeredocs(command).shell),
        heavy: heavy?.words ?? null,
        heavyText: heavy?.text ?? '',
      }
    }
    case 'Read':
      return { ...base, kind: 'read', text: file ? `Reads ${file}` : 'Reads a file' }
    case 'Edit':
    case 'MultiEdit':
    case 'Write':
    case 'NotebookEdit':
      return {
        ...base,
        kind: 'write',
        text: file ? `${name === 'Write' ? 'Writes' : 'Edits'} ${file}` : 'Edits a file',
        files: file && !scratch ? [file] : [],
      }
    case 'Grep':
    case 'Glob':
    case 'LS':
      return { ...base, kind: 'read', text: 'Searches the code' }
    case 'WebFetch':
    case 'WebSearch':
      return { ...base, kind: 'read', text: 'Looks something up on the web' }
    case 'advisor':
      return { ...base, kind: 'think', text: 'Asks the advisor' }
    case 'Agent':
    case 'Task':
      return { ...base, kind: 'brief', text: 'Briefs a new worker' }
    case 'SendMessage':
      return { ...base, kind: 'brief', text: 'Sends a message' }
    case 'SubagentHandback':
      return { ...base, kind: 'done', text: 'Hands in the report' }
    case 'Monitor':
      return { ...base, kind: 'wait', text: 'Watches a job' }
    case 'TaskOutput':
    case 'BashOutput':
      return { ...base, kind: 'wait', text: 'Checks on a job' }
    case 'TaskStop':
    case 'KillShell':
      return { ...base, kind: 'run', text: 'Stops a job' }
    case 'ToolSearch':
    case 'Skill':
      return { ...base, kind: 'read', text: 'Picks up a tool' }
    case 'AskUserQuestion':
    case 'ExitPlanMode':
      return { ...base, kind: 'ask', text: 'Asks you something' }
    case 'TodoWrite':
      return { ...base, kind: 'think', text: 'Updates the plan' }
    default:
      if (/plan|wrap_up/.test(name)) return { ...base, kind: 'think', text: 'Updates the plan' }
      if (WEB.test(name)) return { ...base, kind: 'test', text: 'Checks it in a browser' }
      return { ...base, tool: 'Tool', kind: 'run', text: 'Uses a tool' }
  }
}
