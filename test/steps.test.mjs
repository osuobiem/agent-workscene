import assert from 'node:assert/strict'
import test from 'node:test'
import { describeStep, heavyArgs } from '../lib/steps.mjs'

const bash = (command, more = {}) => describeStep('Bash', { command, ...more }, { heavyScript: '/x/heavy.sh' })

test('kinds of commands', () => {
  const cases = [
    ['cd "/a b/w" && cat docs/songs.md src/a.ts', 'read', 'Reads songs.md and a.ts'],
    ['grep -rn "foo" src', 'read', 'Searches the code'],
    ['git status && git log -3', 'read', 'Looks over the changes'],
    ["sed -i '' 's/a/b/' src/songs.test.ts", 'write', 'Edits songs.test.ts'],
    ["cat > src/new.ts <<'EOF'\npnpm test\ngit push\nEOF", 'write', 'Edits new.ts'],
    ["python3 - <<'E'\np='docs/plans/songs.md'\nopen(p,'w').write(s)\nE", 'write', 'Edits songs.md'],
    ['pnpm exec vitest run src/lib/x.test.ts', 'test', 'Tests x.test.ts'],
    ['pnpm typecheck', 'test', 'Checks types, lint and format'],
    ['git add -A && git commit -qm "x"', 'ship', 'Commits the work'],
    ['git push -u origin feat-x', 'ship', 'Pushes the branch'],
    ['gh pr create --title x', 'pr', 'Opens a pull request'],
    ['for i in $(seq 9); do sleep 5; done', 'wait', 'Waits for a job to end'],
    ['npm run test:unit', 'test', 'Runs the tests'],
    ['cargo test --all', 'test', 'Runs the tests'],
    ['bash tools/local-ci.sh > ci.log; tail ci.log', 'test', 'Runs a full check'],
    ['cd app && FOO=1 ./scripts/deploy.sh | tail -3', 'run', 'Runs a script'],
    ['cat tools/local-ci.sh', 'read', 'Reads local-ci.sh'],
    ['gh pr checks 12 --watch', 'wait', 'Waits for the checks on GitHub'],
    ['cd app && make', 'test', 'Builds the app'],
    ['./gradlew assembleDebug', 'test', 'Builds the app'],
    ['gh issue view 42 -R a/b', 'read', 'Reads issue #42'],
    ['node -e "const x = [\'gh pr create\']"', 'run', 'Runs a small script'],
  ]
  for (const [command, kind, text] of cases) {
    const s = bash(command)
    assert.deepEqual([s.kind, s.text], [kind, text], command)
  }
})

test('a clean description wins, a doubtful one does not', () => {
  assert.equal(bash('ls', { description: 'Look around' }).text, 'Look around')
  assert.equal(bash('ls', { description: 'Use password=abc' }).text, 'Looks through the files')
})

test('files: written ones, by base name, not scratch', () => {
  assert.deepEqual(describeStep('Edit', { file_path: '/a/b/c.ts' }).files, ['c.ts'])
  assert.deepEqual(bash('echo hi > /tmp/x.log 2>&1').files, [])
  assert.deepEqual(bash('node -e "a=>console.log(a)"').files, [])
  assert.deepEqual(bash('node -e "a > spot.tight"').files, [])
})

test('branch and issue come from the command', () => {
  assert.equal(bash('git push -q -u origin blue-buttons').branch, 'blue-buttons')
  assert.equal(bash('git checkout -b feat-1 origin/main').branch, 'feat-1')
  assert.deepEqual(bash('gh issue view 12').issues, [12])
  assert.deepEqual(bash('cat a.md; for n in 51 52; do echo $n; gh issue view $n -R a/b; done').issues, [51, 52])
  assert.deepEqual(bash('for n in 1 2; do echo $n; done').issues, [])
})

test('the shared machine: run, not mentioned', () => {
  const s = '/x/heavy.sh'
  assert.ok(heavyArgs('bash /x/heavy.sh pnpm build', s))
  assert.ok(heavyArgs('cd "/a b"; bash $S/heavy.sh bash -c \'pnpm lint\'', s))
  assert.equal(heavyArgs('cat /x/heavy.sh', s), null)
  assert.equal(heavyArgs('grep heavy.sh notes', s), null)
  assert.equal(heavyArgs('cat /x/heavy.sh; ls', s), null)
  assert.equal(heavyArgs("cat > a.md <<'E'\nbash /x/heavy.sh pnpm build\nE", s), null)
  assert.equal(heavyArgs('bash /x/heavy.sh pnpm build', ''), null)
  assert.equal(bash('bash /x/heavy.sh pnpm build').text, 'Builds the app')
})

test('a server is known by its command', () => {
  for (const c of ['npm run dev', 'pnpm start', 'PORT=1 node server.mjs', 'tail -f x.log', 'python3 -m http.server', 'vitest --watch']) assert.equal(bash(c).server, true, c)
  for (const c of ['npm test', 'bash start-ci.sh', 'gh run watch 5', 'node build.js', 'gh pr checks --watch']) assert.equal(bash(c).server, false, c)
})

test('odd input does not throw', () => {
  for (const input of [null, undefined, 3, 'x', [], { command: 5 }, { file_path: {} }])
    for (const name of ['Bash', 'Read', 'Edit', 'Whatever', undefined]) assert.ok(describeStep(name, input).text)
})

test('no command takes long to read', () => {
  const start = performance.now()
  for (const command of ['for n in ' + '1'.repeat(3000) + ' x', 'pnpm ' + '--filter '.repeat(3000), 'a'.repeat(300_000), 'git '.repeat(90_000), 'cat <<E\n'.repeat(40_000), '/a'.repeat(100_000), 'A=1 '.repeat(40_000), 'npm -x '.repeat(30_000), 'sh -x '.repeat(30_000), 'php '.repeat(50_000)])
    bash(command, { description: command })
  assert.ok(performance.now() - start < 2000)
})
