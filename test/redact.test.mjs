import assert from 'node:assert/strict'
import test from 'node:test'
import { baseName, branchName, clean, looksSecret, prLink } from '../lib/redact.mjs'

// Put together here so that no scanner takes this file for a leak.
const fake = (...parts) => parts.join('')

test('text that may hold a secret is dropped whole', () => {
  for (const s of [
    fake('Use sk', '-ant-abc12345678 for the call'),
    fake('Push with gh', 'p_abcdefghijklmnop1234'),
    fake('AKIA', 'ABCDEFGHIJKLMNOP is the id'),
    fake('Send ey', 'JhbGciOiJIUzI1NiJ9.x.y'),
    'Log in with password: hunter2',
    'Set MY_APP_SECRET=abc and start',
    'Set the token = 12',
    'Connect to postgres://user:pw@localhost/db',
    'Write to someone@example.com',
    'Header Authorization: Bearer abcdefgh123',
    'Key 9f86d081884c7d659a2feaa0c55ad015',
    'Hash aZ9kQ2mX7bL4nP8wR1tY5v',
    'Try key QwErTyUiOpAsDfGhJkLzXcVb',
    fake('Use AS', 'IAABCDEFGHIJKLMNOP'),
    fake('Use SG', '.abcdefghijk.lmnopqrstuv'),
    fake('Use ya', '29.abcdefghijklmnop'),
    'Log in with password hunter2',
    'Set admin password to hunter2',
    'Use pwd: hunter',
    'Enter PIN 4821',
    'Pay with 4111 1111 1111 1111',
    'Send to DE89 3704 0044 0532 0130 00',
    'Call +49 151 23456789',
    'Log in to 10.20.30.40',
    'Check 9f8e7d6c5b4a3f2e',
    'Decode aHVudGVyMg==',
    'Log in as ada@server',
    'curl -u ada:hunter2 host',
    'Use pass\u200bword=hunter',
    'Use password\uff1dhunter',
  ]) assert.equal(clean(s), '', s)
})

test('a secret beyond the cut still drops the text', () => {
  assert.equal(clean(`${'a word '.repeat(30)} password=abc`), '')
})

test('plain descriptions stay, on one line, cut to 120', () => {
  assert.equal(clean('Run the\n unit   tests'), 'Run the unit tests')
  assert.equal(clean('Read sign-in token refresh code'), 'Read sign-in token refresh code')
  assert.equal(clean('x '.repeat(200)).length, 120)
  assert.equal(clean('Read /Users/someone/private/place/notes.md now'), 'Read notes.md now')
  assert.equal(clean('a\u202eb\u0000c'), 'a b c')
  assert.equal(clean({}), '')
  assert.equal(looksSecret('fix-12-the-door-that-would-not-close'), false)
})

test('a home folder keeps its owner to itself, a path keeps its last name', () => {
  for (const [text, expected] of [
    ['List /Users/ada', 'List the home folder'],
    ['Look in /home/ada/ now', 'Look in the home folder now'],
    ['Read C:\\Users\\ada\\private\\notes.txt', 'Read notes.txt'],
    ['List C:\\Users\\ada', 'List the home folder'],
    ['Open ~ada/x', 'Open x'],
    ['Open file:///Users/ada/x.html', 'Open a file'],
    ['Fetch https://intern.example/ada?code=abc', 'Fetch a web address'],
    ['List -Users-ada-code-shop', 'List a project'],
    ['Read src/lib/x.test.ts', 'Read x.test.ts'],
  ]) assert.equal(clean(text), expected)
})

test('what only looks odd stays', () => {
  for (const s of ['Install react@18.2 and next@latest', 'Open the page on localhost:3000', 'Add a /login route', 'Match \\d+ in the parser', 'Reset the password form (#12)', 'Check commit 1a2b3c4', 'Compare 2.1.183 with v22.17.0', 'Rename getUserAccountSettingsFromCache', 'Use 24/7 mode, either/or', 'Edit src/x.ts'])
    assert.equal(clean(s), s)
})

test('base names, branches and PR links', () => {
  assert.equal(baseName('/a/b c/song-form.test.tsx'), 'song-form.test.tsx')
  assert.equal(baseName('/a/b/'), '')
  assert.equal(baseName('<img src=x>.js'), '')
  assert.equal(branchName('blue-buttons'), 'blue-buttons')
  assert.equal(branchName('main'), '')
  assert.equal(branchName('a b'), '')
  assert.deepEqual(prLink('see https://github.com/o/r/pull/12 now'), { number: 12, url: 'https://github.com/o/r/pull/12' })
  assert.equal(prLink('https://evil.example/o/r/pull/12'), null)
})
