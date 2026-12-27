import test from 'node:test'
import assert from 'node:assert'
import { istTime, phaseAt, timeLeft } from './voting.js'

const times = { opensAt: '2026-12-27T11:30:00.000Z', closesAt: '2026-12-28T11:30:00.000Z' }

test('phase follows the window', () => {
  assert.strictEqual(phaseAt(times, Date.parse(times.opensAt) - 1), 'before')
  assert.strictEqual(phaseAt(times, Date.parse(times.opensAt)), 'open')
  assert.strictEqual(phaseAt(times, Date.parse(times.closesAt)), 'closed')
})

test('times read in Indian time', () => {
  assert.strictEqual(istTime(times.opensAt), '27 Dec, 5 PM')
  assert.strictEqual(istTime('2026-12-27T12:00:00Z'), '27 Dec, 5:30 PM')
})

test('time left', () => {
  assert.deepStrictEqual(timeLeft(24 * 3600e3), [[1, 'day'], [0, 'hrs'], [0, 'min'], [0, 'sec']])
  assert.deepStrictEqual(timeLeft(3661e3), [[1, 'hrs'], [1, 'min'], [1, 'sec']])
  assert.deepStrictEqual(timeLeft(-5), [[0, 'hrs'], [0, 'min'], [0, 'sec']])
})
