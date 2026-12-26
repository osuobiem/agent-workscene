// The page around the picture: names on people, the card beside the pointer, the panel, the list.
// Every text from the data goes in through textContent.

export const STATE_COLORS = {
  arriving: '#bfe3ff', reading: '#bfe3ff', thinking: '#e3d2ff', writing: '#c2f3b0', testing: '#dcf59a', machine: '#ffd0a0', delivering: '#ffc4dd',
  waiting: '#ffe78a', queueing: '#ffe78a', stuck: '#ffb3a8', finished: '#cfe6f8', gone: '#e2dbe6', asleep: '#e2dbe6',
}
export const STATE_WORDS = {
  arriving: 'Arriving', reading: 'Reading', thinking: 'Thinking', writing: 'Writing', testing: 'Testing', machine: 'Using the machine', delivering: 'Opening a pull request',
  waiting: 'Waiting', queueing: 'In line for the machine', stuck: 'Stuck', finished: 'Finished', gone: 'Went silent', asleep: 'Asleep',
}

/** el('p', { class: 'x', onclick }, 'text', child…) */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v)
    else node.setAttribute(k, v === true ? '' : v)
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== '') node.append(c) // strings become text nodes
  return node
}

/** A link to GitHub and nowhere else; plain text otherwise. */
export function link(url, text) {
  if (!/^https:\/\/github\.com\/[\w./-]+$/.test(url ?? '')) return el('span', {}, text)
  return el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text)
}

export function duration(ms) {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${m % 60} min`
}
const time = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
export const issueText = (w) => (w.issues ?? []).map((i) => `#${i.number}`).join(', ')
/** Of a very long session only the end is read. */
const stepsOf = (w) => `${w.stepCount}${w.more ? '+' : ''}`
export const worked = (w, now) => (w.finishedAt || (w.state === 'gone' ? w.last : now)) - w.started

const stateTag = (state) => {
  const tag = el('span', { class: 'state' }, STATE_WORDS[state] ?? state)
  tag.style.setProperty('--state', STATE_COLORS[state] ?? '#fff')
  return tag
}

export function tipContent(d, isBoss, words) {
  if (isBoss) return [el('b', {}, `${d.boss} · mission control`), el('p', {}, d.name), el('p', {}, d.now)]
  const issue = issueText(d)
  return [el('b', {}, `${d.name}${issue ? ` · ${issue}` : ''}`), el('p', {}, d.now), el('p', {}, `${words[d.state] ?? ''} · ${d.title}`), d.project ? el('p', {}, d.project) : ''].filter(Boolean)
}

export class Panel {
  constructor(root, { onClose, onOpen, portrait }) {
    Object.assign(this, { root, onClose, onOpen, portrait, id: '', key: '' })
  }

  show(id, d, isBoss, control, words, now = Date.now()) {
    const fresh = this.id !== id
    this.id = id
    const key = JSON.stringify([d, words.id, isBoss && control.workers.map((w) => [w.id, w.state, w.now])])
    if (!fresh && key === this.key) return this.tick(d, isBoss, now)
    this.key = key
    // Keep the place and the focus when the same card is written again.
    const top = this.root.scrollTop
    const focus = this.root.contains(document.activeElement) ? document.activeElement.dataset.f : null
    this.canvas = el('canvas', { width: 144, height: 144, 'aria-hidden': 'true' })
    this.root.replaceChildren(
      el('div', { class: 'top' }, el('div', { class: 'face' }, this.canvas), el('div', {}, el('h2', { id: 'panel-name' }, isBoss ? d.boss : d.name), el('p', {}, isBoss ? 'Mission control' : words[d.state])), el('button', { class: 'close', type: 'button', 'aria-label': 'Close', 'data-f': 'close', onclick: this.onClose }, '×')),
      el('div', { class: 'body' }, ...(isBoss ? this.boss(d) : this.worker(d, control))),
    )
    this.root.hidden = false
    this.redraw()
    this.root.scrollTop = fresh ? 0 : top
    if (focus) this.root.querySelector(`[data-f="${focus}"]`)?.focus({ preventScroll: true })
    this.tick(d, isBoss, now)
  }

  redraw() {
    if (this.id && this.canvas) this.canvas.hidden = !this.portrait(this.id, this.canvas)
  }

  now(d) {
    const p = el('p', { class: 'now' }, d.now)
    p.style.setProperty('--state', STATE_COLORS[d.state] ?? '#e6ebf2')
    return p
  }

  steps(d) {
    if (!d.steps?.length) return []
    return [
      el('h3', {}, 'Last steps'),
      el('ol', {}, d.steps.map((s) => el('li', {}, el('time', {}, time(s.t)), el('span', { class: s.failed && 'failed' }, s.text, s.failed ? ' (failed)' : ''), el('em', {}, s.end ? duration(s.end - s.t) : 'now')))),
    ]
  }

  worker(d, control) {
    const row = (k, v) => (v ? [el('dt', {}, k), el('dd', {}, v)] : [])
    this.elapsed = el('span')
    return [
      el('p', { class: 'task' }, d.title),
      d.issues.length ? el('ul', {}, d.issues.map((i, n) => el('li', { 'data-n': n }, link(i.url, `#${i.number}${i.title && i.title !== d.title ? ` ${i.title}` : ''}`)))) : null,
      el('h3', {}, d.state === 'finished' ? 'Result' : 'Now'),
      this.now(d),
      d.job && d.state !== 'machine' && d.state !== 'queueing' ? el('p', {}, d.job === 'running' ? 'Its job is on the big machine.' : 'Its job waits in line for the big machine.') : null,
      el('dl', {}, row('Time', this.elapsed), row('Steps', stepsOf(d)), row('Model', d.model), row('Branch', d.branch), row('PR', d.pr && link(d.pr.url, `#${d.pr.number}`)), row('Project', d.project), row('For', control.owner && control.name)),
      ...this.steps(d),
      ...(d.files.length ? [el('h3', {}, 'Files edited'), el('p', { class: 'files' }, d.files.join(', '))] : []),
    ].filter(Boolean)
  }

  boss(d) {
    this.elapsed = null
    const live = d.workers.filter((w) => w.state !== 'finished' && w.state !== 'gone')
    return [
      el('p', { class: 'task' }, d.name),
      el('h3', {}, 'Now'),
      this.now(d),
      el('h3', {}, `Workers (${live.length})`),
      live.length ? el('ul', {}, live.map((w) => el('li', {}, el('button', { type: 'button', class: 'who', 'data-f': w.id, onclick: () => this.onOpen(w.id) }, w.name), ` ${issueText(w)} ${w.now}`))) : el('p', {}, 'Nobody at work.'),
      ...this.steps(d),
    ]
  }

  tick(d, isBoss, now) {
    if (!isBoss && this.elapsed) this.elapsed.textContent = duration(worked(d, now))
  }

  hide() {
    this.id = ''
    this.key = ''
    this.root.hidden = true
    this.root.replaceChildren()
  }
}

export function renderList(root, state, open, now = Date.now()) {
  const active = document.activeElement
  const focus = root.contains(active) ? active.dataset.w : null
  const heads = ['Worker', 'Project', 'Task', 'State', 'Now', 'Time', 'Steps', 'Model', 'Branch', 'PR']
  const cell = (cls, ...c) => el('td', { class: cls }, ...c)
  const table = (c) => {
    const order = [...c.workers].sort((a, b) => (a.state === 'finished') - (b.state === 'finished') || (a.state === 'finished' ? b.finishedAt - a.finishedAt : a.started - b.started))
    return el('div', { class: 'scroll' }, el('table', {},
      el('caption', { class: 'sr' }, `Workers of ${c.name}`),
      el('thead', {}, el('tr', {}, heads.map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, order.map((w) => el('tr', {},
        el('th', { scope: 'row' }, el('button', { type: 'button', 'data-w': w.id, onclick: () => open(w.id) }, w.name)),
        cell('', w.project),
        cell('wide', w.issues.flatMap((i) => [link(i.url, `#${i.number}`), ' ']), w.title),
        cell('', stateTag(w.state)),
        cell('wide', w.now),
        cell('n', duration(worked(w, now))),
        cell('n', stepsOf(w)),
        cell('', w.model),
        cell('', w.branch),
        cell('', w.pr ? link(w.pr.url, `#${w.pr.number}`) : ''),
      )))))
  }
  const { working, waiting, done } = state.counts
  root.replaceChildren(
    el('h2', {}, `${working} working, ${waiting} waiting, ${done} done today`),
    ...(state.controls.length ? [] : [el('p', {}, 'No workers right now.')]),
    ...state.controls.flatMap((c) => [el('h2', {}, c.name), c.owner && el('p', {}, el('span', {}, `${c.boss}: ${c.now}`)), table(c)].filter(Boolean)),
  )
  if (focus) root.querySelector(`[data-w="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true })
}
