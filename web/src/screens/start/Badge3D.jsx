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
  g.fillStyle = face.name ? INK : 'rgba(20,20,20,0.32)'
  g.textBaseline = 'alphabetic'
  let y = 110 + size
  for (const l of lines) {
    g.fillText(l, 55, y)
    y += size * 0.98
  }

  // college and department, or a soft bar where they will go
  y += 34
  g.font = '700 42px Figtree, system-ui, sans-serif'
  for (const v of [face.college, face.department]) {
    if (v) {
      for (const l of wrap(g, v, W - 110, 2)) {
        g.fillStyle = INK
        g.fillText(l, 55, y)
        y += 52
      }
    } else {
      g.fillStyle = 'rgba(20,20,20,0.14)'
      roundRect(g, 55, y - 30, 380, 26, 13)
      g.fill()
      y += 52
    }
    y += 6
  }

  g.font = '500 34px ui-monospace, "SF Mono", Menlo, monospace'
  g.fillStyle = INK
  g.fillText(`STUDENT${face.year ? ` · ${face.year}` : ''}`.split('').join(String.fromCharCode(8202)), 55, 690)

  // bottom: cream panel with Lufy, the wordmark and a stamp, then an ink footer bar
  g.fillStyle = CREAM
  g.fillRect(0, 730, W, H - 730)
  g.fillStyle = INK
  g.fillRect(0, 730, W, 8)

  // Lufy medallion
  g.beginPath()
  g.arc(165, 893, 108, 0, Math.PI * 2)
  g.fillStyle = YELLOW
  g.fill()
  g.lineWidth = 8
  g.strokeStyle = INK
  g.stroke()
  if (lufy?.complete && lufy.naturalWidth) g.drawImage(lufy, 165 - 82, 893 - 82, 164, 164)

  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  g.fillStyle = 'rgba(20,20,20,0.55)'
  g.font = '500 26px ui-monospace, "SF Mono", Menlo, monospace'
  g.fillText('MEMBER OF'.split('').join(String.fromCharCode(8202)), 316, 838)
  g.fillStyle = INK
  g.font = '800 68px Figtree, system-ui, sans-serif'
  g.fillText('Sapiens', 312, 906)
  g.fillText('Campus', 312, 970)

  // rubber stamp
  g.save()
  g.translate(640, 808)
  g.rotate(-0.12)
  g.font = '700 40px DynaPuff, system-ui, sans-serif'
  const stamp = face.ready ? 'Ready!' : 'Sapiens'
  const sw = g.measureText(stamp).width + 40
  roundRect(g, -sw / 2, -32, sw, 64, 14)
  g.strokeStyle = '#e0473b'
  g.lineWidth = 5
  g.stroke()
  g.fillStyle = '#e0473b'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(stamp, 0, 2)
  g.restore()

  // footer bar
  g.fillStyle = INK
  g.fillRect(0, 1045, W, H - 1045)
  g.fillStyle = YELLOW
  g.font = '800 34px Figtree, system-ui, sans-serif'
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.fillText('SAPIENS ✦ STUDENT PASS', 55, 1086)
  if (face.year) {
    g.textAlign = 'right'
    g.fillText(`’${String(face.year).slice(-2)}`, W - 55, 1086)
  }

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
