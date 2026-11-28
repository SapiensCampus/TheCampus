import assert from 'node:assert'
import test from 'node:test'
import { counts, messages, toCsv } from './exports.js'

const row = (patch) => ({ name: 'Ana', status: 'approved', goals: {}, ...patch })

test('CSV quotes cells and defuses formulas', () => {
  const [header, line] = toCsv([row({ name: '=HYPERLINK("x")', why: 'a, b\n"c"' })]).split('\r\n')
  assert.ok(header.startsWith('"Name","Email"'))
  assert.ok(line.startsWith('"\'=HYPERLINK(""x"")"'))
  assert.ok(line.endsWith('"a, b\n""c"""'))
})

test('counts and message recipients', () => {
  const rows = [
    row({ track: 'mentored', goals: { 4: { status: 'approved' } }, completed: true }),
    row({ name: 'Ben', track: 'selfpaced', goals: { 1: {} } }),
    row({ name: 'Cara' }),
    row({ name: 'Dev', status: 'declined' }),
  ]
  assert.deepStrictEqual(counts(rows), { joined: 3, active: 2, shortlisted: 1, completed: 1 })
  const tribe = { roleId: 'builders', mentors: [], shortlistedAt: null, weeks: [1, 2, 3, 4].map((n) => ({ goal: `g${n}` })) }
  assert.strictEqual(messages('week1', tribe, rows).length, 3)
  assert.strictEqual(messages('week3', tribe, rows).length, 1)
  assert.strictEqual(messages('shortlist', tribe, rows).length, 0)
  assert.match(messages('shortlist', { ...tribe, shortlistedAt: 'x' }, rows)[1].text, /next tribe/)
  assert.strictEqual(messages('completion', tribe, rows).length, 1)
})
