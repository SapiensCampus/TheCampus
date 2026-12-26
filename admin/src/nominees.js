// Turns rows copied from the nominee sheet (or its CSV) into nominees. The API checks every field again.

export const CATEGORIES = {
  builders: 'Builder', hackers: 'Hacker', creators: 'Creator', connectors: 'Connector', leaders: 'Leader', planners: 'Planner',
}

const COLUMNS = {
  roleId: /categor|award|role/,
  linkedin: /linked\s*in/,
  img: /img|image|photo|picture/,
  poster: /poster/, // used when a row has no image
  about: /about|bio|college|description/,
  name: /name|nominee/,
}

/** Cells from tab- or comma-separated text. Quoted cells may hold separators, quotes and line breaks. */
export function parseCells(text) {
  const sep = text.split('\n', 1)[0].includes('\t') ? '\t' : ','
  const rows = [['']]
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    const row = rows[rows.length - 1]
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c
      else if (text[i + 1] === '"') row[row.length - 1] += text[++i]
      else quoted = false
    } else if (c === '"' && !row[row.length - 1]) quoted = true
    else if (c === sep) row.push('')
    else if (c === '\n') rows.push([''])
    else if (c !== '\r') row[row.length - 1] += c
  }
  return rows.map((r) => r.map((cell) => cell.trim())).filter((r) => r.some(Boolean))
}

/** "Best Builder of the Year", "builders" and "Builder" all mean builders. */
function categoryOf(value) {
  const words = value.toLowerCase()
  return Object.keys(CATEGORIES).find((id) => words.includes(id.slice(0, -1))) || ''
}

/** A full link from a full link, one without https://, or just the ID ("asha-k"). */
export function linkedinUrl(value) {
  if (/^@?[\p{L}\p{N}_-]+$/u.test(value)) return `https://www.linkedin.com/in/${value.replace('@', '')}`
  if (/^([a-z]+\.)?linkedin\.com\//i.test(value)) return `https://${value}`
  return value.replace(/^http:/i, 'https:')
}

/** `{ nominees, problems }` from the pasted text. The first row must hold the column names. */
export function readNominees(text) {
  const [head = [], ...rows] = parseCells(text)
  const taken = new Set()
  const at = {}
  for (const [field, pattern] of Object.entries(COLUMNS)) {
    const i = head.findIndex((h, n) => !taken.has(n) && pattern.test(h.toLowerCase()))
    if (i >= 0) {
      at[field] = i
      taken.add(i)
    }
  }
  const missing = [['roleId', 'Category'], ['name', 'Name'], ['linkedin', 'LinkedIn']].filter(([f]) => at[f] === undefined).map(([, label]) => label)
  if (missing.length) return { nominees: [], problems: [`Copy the heading row too. Missing column: ${missing.join(', ')}.`] }

  const problems = []
  const nominees = rows.map((row, i) => {
    const cell = (field) => (at[field] === undefined ? '' : row[at[field]] || '')
    const n = {
      roleId: categoryOf(cell('roleId')),
      name: cell('name'),
      linkedin: linkedinUrl(cell('linkedin')),
      img: cell('img') || cell('poster'),
      about: cell('about'),
    }
    const who = `Row ${i + 1}${n.name ? ` (${n.name})` : ''}`
    if (!n.name) problems.push(`${who}: no name`)
    if (!n.roleId) problems.push(`${who}: unknown category “${cell('roleId')}”`)
    if (!/^https:\/\/([a-z]+\.)*linkedin\.com\//i.test(n.linkedin)) problems.push(`${who}: no LinkedIn link`)
    return n
  })
  if (!nominees.length) problems.push('No nominees under the heading row.')
  return { nominees, problems }
}

/** Who has the most votes in each category: `{ id, label, votes, leaders }`. More than one leader is a tie; none means no votes yet. */
export function standings(nominees) {
  return Object.entries(CATEGORIES).map(([id, label]) => {
    const list = nominees.filter((n) => n.roleId === id && n.active)
    const top = Math.max(0, ...list.map((n) => n.votes))
    return { id, label, votes: list.reduce((sum, n) => sum + n.votes, 0), leaders: top ? list.filter((n) => n.votes === top) : [] }
  })
}
