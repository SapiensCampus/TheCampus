// Draws the site's cursors and writes src/cursors.css, with every picture inline so none loads late.
// Run `npm run cursors` after a change. Each has a white sticker edge, so it shows on light and dark pages.
import { writeFileSync } from 'node:fs'

const INK = '#141414', YELLOW = '#ffd23f', CREAM = '#fffdf7', PINK = '#ff9ec4'
const n = (x) => +x.toFixed(2)

// the outline is drawn twice: a wide white one for the sticker edge, then the ink
const sticker = (shape, extra = '') =>
  `<g stroke-linejoin='round' stroke-linecap='round'><g fill='#fff' stroke='#fff' stroke-width='5.4'>${shape}</g><g stroke='${INK}' stroke-width='2.2'>${shape}</g>${extra}</g>`
const svg = (body) => `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>${body}</svg>`
const uri = (body) => `url("data:image/svg+xml,${svg(body).replace(/[#%<>]/g, encodeURIComponent)}")`
const line = (d, color, width = 1.8) => `<path d='${d}' fill='none' stroke-linecap='round' stroke='${color}' stroke-width='${width}'/>`

const ARROW = `<path fill='${YELLOW}' d='M4 4 L8.2 24.5 L13.2 18.9 L18 27.2 L22.4 24.7 L17.7 16.6 L25 14.6 Z'/>`
const arrow = sticker(ARROW)

// Lufy's hand, in his varsity cuff
const cuff = (y) => `<rect fill='${YELLOW}' x='9.6' y='${y}' width='14.8' height='5' rx='1.8'/>`
const stripe = (y) => line(`M12.4 ${y + 2.5}H21.6`, INK, 1.3)
const POINT = `<path fill='${CREAM}' d='M11 5.6a2.4 2.4 0 0 1 4.8 0V12.2a2.2 2.2 0 0 1 4 .6a2.2 2.2 0 0 1 3.6 .8a2 2 0 0 1 3.2 1.6V19.4q0 4.4-3.4 6H12.4Q8.6 21.6 6 17.6a2.2 2.2 0 0 1 3.4-2.6L11 16.6Z'/>`
const knuckles = line('M15.8 12.4V16M19.8 13V16M23.4 13.8V16.4', INK, 1.4)
const point = sticker(POINT + cuff(24), knuckles + stripe(24))
// pressed: the hand dips and the tap sparks
const press = `<g transform='translate(1.6 3.4) scale(.9)'>${point}</g>` +
  ['M13.6 1.6V4', 'M5.2 4.4L7 6.2', 'M22 4.4L20.2 6.2'].map((d) => line(d, '#fff', 4.4) + line(d, INK, 2)).join('')

const OPEN = `<path fill='${CREAM}' d='M8.8 8.4a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0V6.6a2 2 0 0 1 4 0V8.8a2 2 0 0 1 4 0V18.4q0 5-3.4 7H12.6Q8.4 22 4.8 17a2.1 2.1 0 0 1 3.2-2.6L8.8 15.2Z'/>`
const grab = sticker(OPEN + cuff(24), line('M12.8 8.4V14M16.8 6.6V14M20.8 8.8V14', INK, 1.4) + stripe(24))
const FIST = `<path fill='${CREAM}' d='M8.8 13.4a2 2 0 0 1 4-1a2 2 0 0 1 4-.5a2 2 0 0 1 4 .5a2 2 0 0 1 4 1.4V19.4q0 4.4-3.4 6H12.6Q8.4 22.6 7.4 18.4q-.4-2.6 1.4-3.4Z'/>`
const grabbing = sticker(FIST + cuff(24), line('M12.8 12.6V16.4M16.8 12V16.4M20.8 12.6V16.4', INK, 1.4) + stripe(24))

const beam = 'M11 5Q14.6 5 16 7Q17.4 5 21 5M16 7V25M11 27Q14.6 27 16 25Q17.4 27 21 27'
const text = `<g stroke-linecap='round'>${line(beam, '#fff', 6)}${line(beam, INK, 2.6)}${line('M16 13.4V18.6', '#fff', 7)}${line('M16 13.6V18.4', INK, 5.2)}${line('M16 14.2V17.8', YELLOW, 2.6)}</g>`

const no = sticker(`<circle cx='16' cy='16' r='10.6' fill='${PINK}'/>`) + line('M9 9L23 23', INK, 4.4)

// the loading banana, turning
const FRAMES = 8
const BANANA = `<path fill='${YELLOW}' d='M9.4 5.2L12.6 4.4Q13 7 14 9Q17.4 16 26 18.6Q28 19.4 27.2 21.4Q24 26.6 17.4 25.4Q8 23 8.4 11Q8.6 8 10 7.4Z'/>`
const banana = sticker(BANANA, line('M12 11.4Q14 19 22.6 21.6', INK, 1.3))
const turn = (i, by = FRAMES) => `rotate(${n((i / by) * 360)} 16 16)`
const wait = (i) => `<g transform='${turn(i)}'>${banana}</g>`
const progress = (i) => `<g transform='scale(.8)'>${arrow}</g><g transform='translate(14.6 14.6) scale(.54)'><g transform='${turn(i)}'>${banana}</g></g>`

const cursors = {
  default: [arrow, 4, 4, 'default'],
  pointer: [point, 13, 4, 'pointer'],
  press: [press, 13, 7, 'pointer'],
  text: [text, 16, 16, 'text'],
  grab: [grab, 16, 15, 'grab'],
  grabbing: [grabbing, 16, 17, 'grabbing'],
  no: [no, 16, 16, 'not-allowed'],
}
const native = Object.entries(cursors).map(([k, c]) => `  --cur-${k}: ${c[3]};`).join('\n')
const drawn = Object.entries(cursors).map(([k, [body, x, y, back]]) => `    --cur-${k}: ${uri(body)} ${x} ${y}, ${back};`).join('\n')
const spin = (name, frame, x, y, back) =>
  `@keyframes ${name} {\n${Array.from({ length: FRAMES }, (_, i) => `  ${n((i / FRAMES) * 100)}%${i ? '' : ', 100%'} { cursor: ${uri(frame(i))} ${x} ${y}, ${back}; }`).join('\n')}\n}`

const css = `/* Made by scripts/cursors.mjs: change it there, then run \`npm run cursors\`.
   Use var(--cur-pointer) and friends in place of the plain cursor names. */
:root {
${native}
}
/* only where there is a mouse */
@media (hover: hover) and (pointer: fine) {
  :root {
${drawn}
  }
}

html { cursor: var(--cur-default); }
:where(a[href], button, select, summary, label, [role='button'], [role='radio'], [role='option'], input:is([type='checkbox'], [type='radio'], [type='range'], [type='file'], [type='submit'])) { cursor: var(--cur-pointer); }
:where(textarea, input:not([type='checkbox'], [type='radio'], [type='range'], [type='file'], [type='submit'], [type='button']), [contenteditable='true']) { cursor: var(--cur-text); }

/* a state swaps the picture behind the name, so it wins whatever class set the cursor */
:is(a[href], button, summary, label, [role='button'], [role='radio'], [role='option']):active { --cur-pointer: var(--cur-press); }
:is(:disabled, [aria-disabled='true']) { --cur-pointer: var(--cur-no); --cur-text: var(--cur-no); }

/* Loading. The full-screen scene shows the spinning banana; anything marked aria-busy shows it beside the arrow. */
@media (hover: hover) and (pointer: fine) {
  html:has([aria-busy='true']) { cursor: ${uri(progress(0))} 3 3, progress; animation: cur-progress 0.8s step-end infinite; }
  html:has(.boot) { cursor: ${uri(wait(0))} 16 16, wait; animation: cur-wait 0.8s step-end infinite; }
  [aria-busy='true']:disabled { cursor: inherit !important; }
  @media (prefers-reduced-motion: reduce) { html:has(.boot, [aria-busy='true']) { animation: none; } }
}
${spin('cur-progress', progress, 3, 3, 'progress')}
${spin('cur-wait', wait, 16, 16, 'wait')}
`
for (const file of ['../src/cursors.css', '../../admin/src/cursors.css']) writeFileSync(new URL(file, import.meta.url), css)

// a sheet to look at while drawing: node scripts/cursors.mjs sheet.html
if (process.argv[2]) {
  const all = [...Object.entries(cursors).map(([k, c]) => [k, c[0]]), ['wait', wait(0)], ['wait 3', wait(3)], ['progress', progress(0)], ['progress 3', progress(3)]]
  const cell = ([k, b]) => `<div>${svg(b)}${svg(b).replace("width='32' height='32'", "width='128' height='128'")}<br>${k}</div>`
  const row = (bg, ink) => `<section style="background:${bg};color:${ink}">${all.map(cell).join('')}</section>`
  writeFileSync(process.argv[2], `<meta charset=utf-8><style>body{margin:0;font:14px sans-serif}section{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;padding:16px}</style>${row('#fffdf7', '#141414')}${row('#0a0a0d', '#fff')}`)
}
