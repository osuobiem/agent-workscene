import assert from 'node:assert/strict'
import test from 'node:test'
import { areasOf, awake } from '../public/layout.js'

test('the light goes out only when nobody works and every mission control sleeps', () => {
  const room = { id: 'floor', owner: null, state: 'asleep', live: 0 }
  const boss = (state, live = 0) => ({ id: 'b', owner: 'x', state, live })
  assert.equal(awake([]), false)
  assert.equal(awake([room]), false)
  assert.equal(awake([boss('asleep')]), false)
  assert.equal(awake([boss('waiting')]), true)
  assert.equal(awake([room, boss('asleep'), boss('thinking')]), true)
  assert.equal(awake([boss('asleep', 1)]), true)
  assert.equal(awake([{ ...room, live: 1 }]), true)
})

test('the room nobody leads closes while nobody works in it, unless it is the only one', () => {
  const [room, led] = [{ id: 'floor', owner: null }, { id: 'b', owner: 'x' }]
  assert.deepEqual(areasOf([room, led], () => 0).map((a) => a.id), ['b'])
  assert.deepEqual(areasOf([room, led], () => 1).map((a) => a.id), ['floor', 'b'])
  assert.deepEqual(areasOf([room], () => 0).map((a) => a.id), ['floor'])
})
