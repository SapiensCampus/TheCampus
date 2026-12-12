import { useEffect, useRef, useState } from 'react'
import { FONT, Garden, SENT } from './garden'

// bg, flower, stem & leaf, flower line, type
const PALETTES = [
  { name: 'Night', bg: '#141414', flower: '#FF5A4E', stem: '#7FD18B', line: '#FFD6CF', text: '#FFFDF7' },
  { name: 'Butter', bg: '#FFD23F', flower: '#E4002B', stem: '#0F5132', line: '#FFC2C2', text: '#141414' },
  { name: 'Paper', bg: '#FFFDF7', flower: '#FF3B1F', stem: '#1C2B8F', line: '#FFD2C4', text: '#141414' },
  { name: 'Mint', bg: '#B8F0C8', flower: '#C8102E', stem: '#274690', line: '#FFE3E6', text: '#141414' },
]

const SEED_WORD = 'college sapien'

export default function TypeGarden() {
  const wrap = useRef(null)
  const cv = useRef(null)
  const inp = useRef(null)
  const garden = useRef(null)
  const [pal] = useState(0)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const g = new Garden(cv.current, { palette: PALETTES[0], boil: !reduce })
    garden.current = g
    g.resize()

    const ro = new ResizeObserver(() => g.resize())
    ro.observe(cv.current)
    document.fonts?.load(`700 100px ${FONT}`).then(() => g.fontsReady()).catch(() => {})

    // draw only while on screen; the first time it shows, the seed word types itself
    let raf = 0, seeded = false, timers = []
    const loop = t => { raf = requestAnimationFrame(loop); g.frame(t) }
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting) {
        if (!raf) raf = requestAnimationFrame(loop)
        if (!seeded) {
          seeded = true
          ;[...SEED_WORD].forEach((ch, i) => timers.push(setTimeout(() => {
            if (!g.lastKey) g.add(ch, performance.now())
          }, 300 + i * 160)))
        }
      } else if (raf) { cancelAnimationFrame(raf); raf = 0 }
    }, { threshold: 0.25 })
    io.observe(wrap.current)

    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); timers.forEach(clearTimeout) }
  }, [])

  useEffect(() => { garden.current?.setPalette(PALETTES[pal]) }, [pal])

  const local = e => {
    const r = cv.current.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const onMove = e => {
    const g = garden.current
    if (e.pointerType !== 'mouse' && e.type === 'pointerup') { g.mx = null; return }
    ;[g.mx, g.my] = local(e)
  }
  const onDown = e => {
    if (e.target !== cv.current) return
    const [x, y] = local(e)
    garden.current.spawnFly(x, y)
    if (e.pointerType === 'mouse') { e.preventDefault(); inp.current.focus({ preventScroll: true }) }
  }
  // touch: the tap's click opens the keyboard
  const onClick = e => { if (e.target === cv.current) inp.current.focus({ preventScroll: true }) }
  const onKey = e => { if (garden.current.key(e)) e.preventDefault() }
  const composing = useRef(false)

  return (
    <div
      ref={wrap}
      className="tg"
      style={{ '--tg-bg': PALETTES[pal].bg, '--tg-fg': PALETTES[pal].text }}
      onPointerMove={onMove}
      onPointerLeave={() => { garden.current.mx = null }}
      onPointerUp={onMove}
      onPointerDown={onDown}
      onClick={onClick}
    >
      <canvas ref={cv} className="tg-canvas" aria-hidden="true" />
      <input
        ref={inp}
        className="tg-input"
        aria-label="Type to grow a garden"
        defaultValue={SENT}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
        onKeyDown={onKey}
        onInput={e => garden.current.inputDiff(e.target, composing.current)}
        onCompositionStart={() => { composing.current = true }}
        onCompositionEnd={e => { composing.current = false; const el = e.target; setTimeout(() => garden.current.inputDiff(el, false), 0) }}
        onFocus={() => { garden.current.caret = true }}
        onBlur={() => { garden.current.caret = false }}
      />
    </div>
  )
}
