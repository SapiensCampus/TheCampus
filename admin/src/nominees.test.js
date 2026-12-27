import test from 'node:test'
import assert from 'node:assert'
import { parseCells, readNominees, standings } from './nominees.js'

test('reads rows copied from the sheet, in any column order', () => {
  const { nominees, problems } = readNominees(
    'Category\tNominee Name\tPoster link\tLinkedIn ID\nBest Builder of the Year\tAsha\thttps://x.test/a.png\twww.linkedin.com/in/asha\r\nleaders\tBala\t\thttp://linkedin.com/in/bala\n'
  )
  assert.deepStrictEqual(problems, [])
  assert.deepStrictEqual(nominees, [
    { roleId: 'builders', name: 'Asha', linkedin: 'https://www.linkedin.com/in/asha', img: 'https://x.test/a.png', about: '' },
    { roleId: 'leaders', name: 'Bala', linkedin: 'https://linkedin.com/in/bala', img: '', about: '' },
  ])
})

test('reads CSV with quoted cells', () => {
  assert.deepStrictEqual(parseCells('a,b\n"x, ""y""\nz",2'), [['a', 'b'], ['x, "y"\nz', '2']])
})

test('says what is wrong', () => {
  assert.match(readNominees('Asha\tBuilder').problems[0], /Missing column: Category, Name, LinkedIn/)
  assert.strictEqual(readNominees('Category\tName\tLinkedIn\nWizard\t\tAsha K').problems.length, 3)
  assert.strictEqual(readNominees('Category\tName\tLinkedIn').problems.length, 1)
})

test('a bare LinkedIn ID becomes a link', () => {
  const link = (id) => readNominees(`Category\tName\tLinkedIn ID\nBuilder\tAsha\t${id}`).nominees[0].linkedin
  assert.strictEqual(link('asha-k'), 'https://www.linkedin.com/in/asha-k')
  assert.strictEqual(link('@asha-k'), 'https://www.linkedin.com/in/asha-k')
})

test('the picture comes from an Image column, or a Poster column when that is empty', () => {
  const { nominees } = readNominees('category\tname\tposter\tlinkedin\timage\nBuilder\tAsha\thttps://x.test/p.png\tasha\thttps://x.test/i.png\nBuilder\tBala\thttps://x.test/p.png\tbala\t')
  assert.deepStrictEqual(nominees.map((n) => n.img), ['https://x.test/i.png', 'https://x.test/p.png'])
})

test('finds the leader in each category, with ties and without people taken off', () => {
  const n = (name, roleId, votes, active = true) => ({ name, roleId, votes, active })
  const rows = standings([n('Asha', 'builders', 3), n('Bala', 'builders', 1), n('Gone', 'builders', 9, false), n('Chitra', 'leaders', 2), n('Dev', 'leaders', 2), n('Eva', 'hackers', 0)])
  const of = (id) => rows.find((r) => r.id === id)
  assert.strictEqual(rows.length, 6)
  assert.deepStrictEqual([of('builders').leaders.map((l) => l.name), of('builders').votes], [['Asha'], 4])
  assert.deepStrictEqual(of('leaders').leaders.map((l) => l.name), ['Chitra', 'Dev'])
  assert.deepStrictEqual(of('hackers').leaders, [])
})
