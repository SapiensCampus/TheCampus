import { useEffect, useMemo, useState } from 'react'
import Lanyard from './Lanyard'

// The student badge on a lanyard (React Bits Lanyard): grab it, drag it, throw it, click to
// flip it. The face is painted from the profile answers, so it updates as the student types.

const W = 800
const H = 1125
const CORAL = '#ff6a3d'
const YELLOW = '#ffd23f'
const INK = '#141414'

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

function hash(str) {
  let h = 2166136261
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}

const PAPER = '#f7efe2'
const DEEP = '#7a2610' // coral's dark, for type on paper
const SPLIT = 545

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

// coral family, dark to light, with a yellow top
const RAMP = ['#b83d1a', '#d24a22', '#e8572c', '#ff6a3d', '#ff8448', '#ffa253', '#ffc24a', '#ffd23f']

// a soft pixel mosaic (burst, swirl or streaks, picked by the name) with the initial
// set in cream pixels, after the reference cards
function drawMosaic(g, face) {
  const seed = hash((face.name || 'Sapiens').trim().toLowerCase())
  const kind = seed % 3
  const phase = (seed % 628) / 100
  const CELL = 32
  const cols = Math.ceil(W / CELL)
  const rows = Math.ceil(SPLIT / CELL)
  const cx = cols / 2 - 0.5
  const cy = 2
  const noise = (x, y) => {
    const n = Math.sin((x * 127.1 + y * 311.7 + (seed % 997)) * 0.731) * 43758.5453
    return n - Math.floor(n)
  }

  // one pixel per cell on a small canvas, scaled up twice: crisp, then a soft pass on top
  const small = document.createElement('canvas')
  small.width = cols
  small.height = rows
  const s = small.getContext('2d')
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = x - cx
      const dy = (y - cy) * 1.1
      const d = Math.hypot(dx, dy)
      const a = Math.atan2(dy, dx)
      let v
      if (kind === 0) v = Math.sin(d * 0.85 - phase) // rings out of the hole
      else if (kind === 1) v = Math.sin(a * 4 + d * 0.45 + phase) // swirl
      else v = Math.sin((x * 0.9 - y * 0.5) * 0.5 + phase) * 0.8 + Math.sin(y * 0.3 + phase) * 0.3 // streaks
      v = 0.5 + 0.34 * v + (noise(x, y) - 0.5) * 0.5
      const i = Math.max(0, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))))
      s.fillStyle = RAMP[i]
      s.fillRect(x, y, 1, 1)
    }
  }
  g.save()
  g.imageSmoothingEnabled = false
  g.drawImage(small, 0, 0, cols * CELL, rows * CELL)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.globalAlpha = 0.45
  g.filter = 'blur(10px)'
  g.drawImage(small, 0, 0, cols * CELL, rows * CELL)
  g.filter = 'none'
  g.globalAlpha = 1

  // the initial, centred on the grid, in cream with a deep shadow
  const letter = (face.name || '').trim().charAt(0).toUpperCase()
  const bits = PIXEL[letter] || PIXEL.S
  const gx = Math.round(cols / 2 - 2.5) * CELL
  const gy = Math.round(rows / 2 - 2.5) * CELL
  for (const [color, off] of [[RAMP[0], 8], [PAPER, 0]]) {
    g.fillStyle = color
    for (let i = 0; i < 35; i++) {
      if (bits[i] !== '1') continue
      g.fillRect(gx + (i % 5) * CELL + off, gy + Math.floor(i / 5) * CELL + off, CELL, CELL)
    }
  }
  g.restore()
}

function drawFront(g, face, lufy) {
  g.save()
  drawMosaic(g, face)

  // paper panel
  g.fillStyle = PAPER
  g.fillRect(0, SPLIT, W, H - SPLIT)

  const left = 56
  const maxW = W - left * 2
  const role = `Student${face.year ? ` · Batch of ${face.year}` : ''}`
  const name = face.name || 'Your name'
  const details = [face.college, face.department]

  // fit the stack between the split and the footer: shrink the name until it does
  const top = SPLIT + 70
  const bottom = 985
  let size = 128
  let lines
  let detailLines
  let height
  for (;;) {
    g.font = `800 ${size}px Figtree, system-ui, sans-serif`
    lines = wrap(g, name, maxW, 2)
    g.font = '600 34px Figtree, system-ui, sans-serif'
    detailLines = details.map((v) => (v ? wrap(g, v, maxW, 2) : null))
    const nDetail = detailLines.reduce((k, d) => k + (d ? d.length : 1), 0)
    height = 30 + 26 + size * 0.74 + (lines.length - 1) * size * 0.98 + 30 + nDetail * 44
    if (top + height <= bottom || size <= 64) break
    size -= 6
  }

  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  let y = top + 30
  g.font = '700 32px Figtree, system-ui, sans-serif'
  g.fillStyle = '#c2441b'
  g.fillText(role, left, y)

  y += 26 + size * 0.74
  g.font = `800 ${size}px Figtree, system-ui, sans-serif`
  g.fillStyle = face.name ? DEEP : 'rgba(122,38,16,0.28)'
  lines.forEach((l, i) => g.fillText(l, left - 4, y + i * size * 0.98))
  y += (lines.length - 1) * size * 0.98 + 30

  g.font = '600 34px Figtree, system-ui, sans-serif'
  for (const d of detailLines) {
    y += 44
    if (d) {
      g.fillStyle = DEEP
      d.forEach((l, i) => g.fillText(l, left, y - 10 + i * 44))
      y += (d.length - 1) * 44
    } else {
      g.fillStyle = 'rgba(122,38,16,0.14)'
      roundRect(g, left, y - 34, 360, 22, 11)
      g.fill()
    }
  }

  // footer: the mark on the left, the pass on the right
  const fy = 1062
  if (lufy?.complete && lufy.naturalWidth) g.drawImage(lufy, left, fy - 30, 58, 58)
  g.fillStyle = DEEP
  g.font = '800 40px Figtree, system-ui, sans-serif'
  g.textBaseline = 'middle'
  g.fillText('SapiensCampus', left + 70, fy)
  g.textAlign = 'right'
  g.font = '600 24px Figtree, system-ui, sans-serif'
  g.fillText(face.ready ? 'Ready to go' : 'Student pass', W - left, fy - 16)
  g.fillText(face.year ? `Batch ’${String(face.year).slice(-2)}` : 'SapiensCampus', W - left, fy + 16)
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
