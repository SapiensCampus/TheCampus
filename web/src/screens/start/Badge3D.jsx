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

// dashed rays bursting from the clip hole, like a sun; the name seeds the dashes
function drawRays(g, seed) {
  let n = seed || 1
  const rnd = () => {
    n = (Math.imul(n ^ (n >>> 15), 2246822507) + 0x9e3779b9) >>> 0
    return n / 4294967296
  }
  g.save()
  g.beginPath()
  g.rect(0, 0, W, SPLIT)
  g.clip()
  g.fillStyle = CORAL
  g.fillRect(0, 0, W, SPLIT)
  const cx = W / 2
  const cy = 64
  const COUNT = 42
  g.lineCap = 'butt'
  for (let i = 0; i < COUNT; i++) {
    const a = (i / COUNT) * Math.PI * 2 + (rnd() - 0.5) * 0.03
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    let r = 62 + rnd() * 26
    g.lineWidth = 13 + rnd() * 5
    g.strokeStyle = i % 3 === 2 ? '#ffb07a' : YELLOW
    while (r < 900) {
      const len = 50 + rnd() * 130
      g.beginPath()
      g.moveTo(cx + dx * r, cy + dy * r)
      g.lineTo(cx + dx * (r + len), cy + dy * (r + len))
      g.stroke()
      r += len + 30 + rnd() * 60
    }
  }
  // a darker ring round the hole
  g.beginPath()
  g.arc(cx, cy, 50, 0, Math.PI * 2)
  g.fillStyle = '#e8532a'
  g.fill()
  g.restore()
}

function drawFront(g, face, lufy) {
  g.save()
  drawRays(g, hash((face.name || 'Sapiens').trim().toLowerCase()))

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
