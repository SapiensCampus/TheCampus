import test from 'node:test'
import assert from 'node:assert'
import { matchOptions } from './search.js'

const options = [
  'Computer Science and Engineering',
  'Computer Science and Engineering (Cyber Security)',
  'Information Technology',
  'R.M.K. Engineering College',
  'College of Engineering Guindy',
].map((name) => ({ name }))
const find = (q) => matchOptions(options, q).map((o) => o.name)

test('matches words, initials and punctuation-free spellings', () => {
  assert.strictEqual(find('').length, options.length)
  assert.deepStrictEqual(find('cse'), [options[0].name, options[1].name])
  assert.strictEqual(find('it')[0], 'Information Technology')
  assert.deepStrictEqual(find('rmk eng'), ['R.M.K. Engineering College'])
  assert.deepStrictEqual(find('rmk'), ['R.M.K. Engineering College'])
  assert.deepStrictEqual(find('eng guindy'), ['College of Engineering Guindy'])
  assert.deepStrictEqual(find('zzz'), [])
})
