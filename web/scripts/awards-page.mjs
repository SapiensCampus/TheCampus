// Link-preview crawlers don't run JavaScript, so the awards pages need their own HTML file.
// This writes dist/awards.html: the same app with the awards tags. firebase.json serves it for
// /vote, /awards and /campus/awards.
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// While voting runs, every link to the site shows the awards card, even old ones like /#/vote (apps never send the
// part after #, so those look like the home page). Voting ends 28 Dec 2026, 5 PM IST: set this to false after that.
const AWARDS_EVERYWHERE = true

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const description = 'Six awards for students across Tamil Nadu. Meet the nominees and vote for your Student of the Year.'
const tags = {
  'name="description"': description,
  'property="og:url"': 'https://sapienscampus.in/vote',
  'property="og:title"': 'Sapiens Awards 2026',
  'property="og:description"': description,
  'property="og:image"': 'https://sapienscampus.in/og/awards.jpg',
  'property="og:image:alt"': 'Sapiens Awards 2026. Six gold medals, each with its award’s animal mascot.',
}

let html = readFileSync(join(dist, 'index.html'), 'utf8')
function swap(pattern, text) {
  if (!pattern.test(html)) throw new Error(`awards-page: nothing in index.html matches ${pattern}`)
  html = html.replace(pattern, text)
}
swap(/<title>[^<]*<\/title>/, '<title>Sapiens Awards 2026 | SapiensCampus</title>')
const setTag = (key) => swap(new RegExp(`<meta\\s+${key}\\s+content="[^"]*"\\s*/?>`), `<meta ${key} content="${tags[key]}" />`)
Object.keys(tags).forEach(setTag)
writeFileSync(join(dist, 'awards.html'), html)
console.log('Wrote dist/awards.html')

if (AWARDS_EVERYWHERE) {
  // only the link card: the home page keeps its own title, description and address for search
  html = readFileSync(join(dist, 'index.html'), 'utf8')
  for (const key of ['og:title', 'og:description', 'og:image', 'og:image:alt']) setTag(`property="${key}"`)
  writeFileSync(join(dist, 'index.html'), html)
  console.log('Put the awards link card on every page')
}
