import { useEffect, useMemo, useState } from 'react'
import Lanyard from './Lanyard'

// The student badge on a lanyard (React Bits Lanyard): grab it, drag it, throw it, click to
// flip it. The face is painted from the profile answers, so it updates as the student types.

const W = 800
const H = 1125
const CORAL = '#ff6a3d'
const CREAM = '#f4f1ea'
const YELLOW = '#ffd23f'
const INK = '#141414'
const CREAM_TEXT = '#fffdf7'

function roundRect(g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

// split text into at most `max` lines that fit `width`; the last line gets an ellipsis if cut
function wrap(g, text, width, max) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width <= width || !line) line = t
    else {
      lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  if (lines.length > max) {
    const kept = lines.slice(0, max)
    let last = kept[max - 1]
    while (g.measureText(`${last}…`).width > width && last.length) last = last.slice(0, -1)
    kept[max - 1] = `${last}…`
    return kept
  }
  return lines
}

// 5x7 pixel letters for the glyph on the mosaic
const PIXEL = {
  A: '11111100011000111111100011000110001', B: '11110100011000111110100011000111110',
  C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001',
  I: '01110001000010000100001000010001110', J: '00111000100001000010000101001001100',
  K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001',
  O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
}
// dark to light, one warm family
const RAMP = ['#b83d1a', '#d94c22', '#f05f30', '#ff7a3a', '#ff9a3e', '#ffb842', '#ffd23f']

function hash(str) {
  let h = 2166136261
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}

function drawMosaic(g, face) {
  const TOP = 738
  const CELL = 30
  const cols = Math.ceil(W / CELL)
  const rows = Math.ceil((H - TOP) / CELL)
  const seed = hash((face.name || 'Sapiens').trim().toLowerCase())
  const kind = seed % 3
  const phase = (seed % 628) / 100
  const cx = 13.2
  const cy = 5
  const noise = (x, y) => {
    const n = Math.sin((x * 127.1 + y * 311.7 + seed % 997) * 0.731) * 43758.5453
    return n - Math.floor(n)
  }

  g.fillStyle = CREAM_TEXT
  g.fillRect(0, 730, W, 6)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = x - cx
      const dy = y - cy
      const d = Math.hypot(dx, dy)
      const a = Math.atan2(dy, dx)
      let v
      if (kind === 0) v = Math.sin(d * 0.95 + phase) // radial burst
      else if (kind === 1) v = Math.sin(a * 3 + d * 0.55 + phase) // swirl
      else v = Math.sin((x + y * 0.7) * 0.55 + phase) * 0.8 + Math.sin(x * 0.21 - phase) * 0.3 // streaks
      v = 0.5 + 0.35 * v + (noise(x, y) - 0.5) * 0.45
      // the last rows sink dark so the label reads
      if (y >= rows - 3) v = Math.min(v, 0.08 + (rows - 1 - y) * 0.06)
      const i = Math.max(0, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))))
      g.fillStyle = RAMP[i]
      g.fillRect(x * CELL, TOP + y * CELL, CELL + 0.5, CELL + 0.5)
    }
  }

  // the initial, in cream pixels with a hard ink shadow
  const letter = (face.name || '').trim().charAt(0).toUpperCase()
  const bits = PIXEL[letter] || PIXEL.S
  const gx = 11 * CELL
  const gy = TOP + 1 * CELL
  for (const [color, off] of [[RAMP[0], 7], [CREAM_TEXT, 0]]) {
    g.fillStyle = color
    for (let i = 0; i < 35; i++) {
      if (bits[i] !== '1') continue
      g.fillRect(gx + (i % 5) * CELL + off, gy + Math.floor(i / 5) * CELL + off, CELL, CELL)
    }
  }

  // stamp, top right
  g.save()
  g.translate(680, 790)
  g.rotate(-0.12)
  g.font = '700 38px DynaPuff, system-ui, sans-serif'
  const stamp = face.ready ? 'Ready!' : 'Sapiens'
  const sw = g.measureText(stamp).width + 40
  g.fillStyle = '#fffdf7'
  roundRect(g, -sw / 2, -31, sw, 62, 14)
  g.fill()
  g.fillStyle = RAMP[1]
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(stamp, 0, 2)
  g.restore()

  // label on the dark rows
  g.fillStyle = '#fffdf7'
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.font = '800 40px Figtree, system-ui, sans-serif'
  g.fillText('SapiensCampus', 44, H - 52)
  if (face.year) {
    g.textAlign = 'right'
    g.font = '500 30px ui-monospace, "SF Mono", Menlo, monospace'
    g.fillText(`BATCH ’${String(face.year).slice(-2)}`, W - 44, H - 50)
  }
}

function drawFront(g, face, lufy) {
  g.save()

  // top block: the name, set large
  g.fillStyle = CORAL
  g.fillRect(0, 0, W, 730)

  const name = face.name || 'Your name'
  let size = 170
  let lines
  do {
    g.font = `800 ${size}px Figtree, system-ui, sans-serif`
    lines = wrap(g, name, W - 110, 2)
    size -= 6
  } while ((lines.some((l) => g.measureText(l).width > W - 110) || (lines.length > 1 && size > 120)) && size > 70)

  // lay the text out as one stack with even gaps, centred in the coral block
  g.font = '700 42px Figtree, system-ui, sans-serif'
  const details = [face.college, face.department].map((v) => (v ? wrap(g, v, W - 110, 2) : null))
  const NAME_LH = size * 0.95
  const LINE = 52
  const GAP = 48
  const nameH = size * 0.74 + (lines.length - 1) * NAME_LH
  const detailH = details.reduce((h, d) => h + (d ? d.length : 1) * LINE, 0) - (LINE - 32)
  const total = nameH + GAP + detailH + GAP + 24
  let y = 90 + (640 - total) / 2

  g.textBaseline = 'alphabetic'
  g.textAlign = 'left'
  g.fillStyle = face.name ? CREAM_TEXT : 'rgba(255,253,247,0.45)'
  g.font = `800 ${size}px Figtree, system-ui, sans-serif`
  y += size * 0.74
  lines.forEach((l, i) => g.fillText(l, 55, y + i * NAME_LH))
  y += (lines.length - 1) * NAME_LH + GAP + 32

  g.font = '700 42px Figtree, system-ui, sans-serif'
  for (const d of details) {
    if (d) {
      g.fillStyle = CREAM_TEXT
      d.forEach((l, i) => g.fillText(l, 55, y + i * LINE))
      y += d.length * LINE
    } else {
      g.fillStyle = 'rgba(255,253,247,0.3)'
      roundRect(g, 55, y - 28, 380, 24, 12)
      g.fill()
      y += LINE
    }
  }
  y += GAP + 24 - LINE

  g.font = '500 32px ui-monospace, "SF Mono", Menlo, monospace'
  g.fillStyle = 'rgba(255,253,247,0.85)'
  g.fillText(`STUDENT${face.year ? ` · ${face.year}` : ''}`.split('').join(String.fromCharCode(8202)), 55, y)

  // bottom: a pixel mosaic seeded by the name, with the initial as a pixel glyph
  drawMosaic(g, face)

  g.restore()
}

function drawBack(g, lufy) {
  g.save()
  g.fillStyle = YELLOW
  g.fillRect(0, 0, W, H)
  g.fillStyle = 'rgba(20,20,20,0.12)'
  for (let x = 20; x < W; x += 44) for (let y = 20; y < H; y += 44) {
    g.beginPath()
    g.arc(x, y, 4, 0, Math.PI * 2)
    g.fill()
  }
  if (lufy?.complete && lufy.naturalWidth) g.drawImage(lufy, W / 2 - 170, 300, 340, 340)
  g.fillStyle = INK
  g.textAlign = 'center'
  g.font = '800 88px Figtree, system-ui, sans-serif'
  g.fillText('SapiensCampus', W / 2, 780)
  g.font = '700 46px DynaPuff, system-ui, sans-serif'
  g.fillText('Explore. Evelve. Engineer.', W / 2, 860)
  g.restore()
}

function paint(draw, type = 'image/jpeg') {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  draw(c.getContext('2d'))
  return c.toDataURL(type, 0.92)
}

function strapImage() {
  const c = document.createElement('canvas')
  c.width = 520
  c.height = 120
  const g = c.getContext('2d')
  g.fillStyle = YELLOW
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = INK
  g.font = '800 70px Figtree, system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('SAPIENS ✦', c.width / 2, 64)
  return c.toDataURL('image/png')
}

export default function Badge3D({ face, label }) {
  const [ready, setReady] = useState(0)
  const lufy = useMemo(() => {
    const img = new Image()
    img.src = '/lufy-icon.png'
    return img
  }, [])
  // repaint once the web fonts and Lufy are in
  useEffect(() => {
    let live = true
    const bump = () => live && setReady((n) => n + 1)
    document.fonts?.ready.then(bump)
    if (lufy.complete) bump()
    else lufy.onload = bump
    return () => {
      live = false
    }
  }, [lufy])

  const front = useMemo(
    () => paint((g) => drawFront(g, face, lufy)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [face.name, face.college, face.department, face.year, face.ready, ready, lufy],
  )
  const back = useMemo(() => paint((g) => drawBack(g, lufy)), [ready, lufy])
  const strap = useMemo(() => strapImage(), [ready])

  return (
    <div className="pf-3d" role="img" aria-label={label}>
      <Lanyard
        frontImage={front}
        backImage={back}
        strapImage={strap}
        cardColor="#fffdf7"
        finish="glossy"
        cornerRadius={0.25}
        size={0.46}
        strapLength={0.32}
        strapWidth={0.8}
        metal="silver"
        breeze={0.25}
      />
    </div>
  )
}
