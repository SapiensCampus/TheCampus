import { useEffect, useRef } from 'react'

// Lufy's head peeking up from the bottom of a panel. The pupils are live: they follow the
// pointer, read along while you type, and look away (up and off) while a password is typed.
// The head art has its pupils painted out (lufy-head-eyeless.webp) so these can move.

const IMG_W = 900
const IMG_H = 697
// pupil rest spots, nudged a little off the nose so they have room both ways
const EYES = [
  [330, 389],
  [574, 389],
]
const PUPIL = 72 // diameter, in image pixels
// how far each pupil may travel inside its lens (image pixels), measured off the art
const ROOM = [
  { l: 50, r: 20, u: 19, d: 19 },
  { l: 20, r: 50, u: 19, d: 19 },
]

// the six role mascots, drifting behind Lufy in rows
const ROLES = [
  ['builders', '#ffc59e', '/mascots/builders-beaver.webp'],
  ['hackers', '#ffb347', '/mascots/hackers-fox.webp'],
  ['creators', '#b8f0a6', '/mascots/creators-peacock.webp'],
  ['leaders', '#ff9ec4', '/mascots/leaders-wolf.webp'],
  ['connectors', '#9ed8ff', '/mascots/connectors-dolphin.webp'],
  ['planners', '#e6f07a', '/mascots/planners-spider.webp'],
]
const ROWS = 9

export function RoleRows() {
  return (
    <div className="lp-rows" aria-hidden="true">
      {Array.from({ length: ROWS }, (_, r) => {
        const row = ROLES.map((_, k) => ROLES[(k + r * 2) % ROLES.length])
        const words = row.map(([w, , src]) => (
          <span key={w}>
            <img src={src} alt="" draggable="false" />
          </span>
        ))
        return (
          <div key={r} className="lp-row" style={{ '--dur': `${70 + r * 9}s`, '--dir': r % 2 ? 'reverse' : 'normal' }}>
            <div className="lp-track">
              {words}
              {words}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function LufyPeek({ say }) {
  const head = useRef(null)
  const pupils = useRef([])

  useEffect(() => {
    const el = head.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let pointer = null
    let movedAt = 0
    let raf = 0
    const cur = EYES.map(() => ({ x: 0, y: 0.2 }))

    // where an eye should look, as -1..1 of its travel
    const aim = (i) => {
      const r = el.getBoundingClientRect()
      const s = r.width / IMG_W
      const ex = r.left + EYES[i][0] * s
      const ey = r.top + EYES[i][1] * s
      const f = document.activeElement
      if (f?.type === 'password') return { x: i ? 0.9 : 0.6, y: -1 } // not peeking
      let tx
      let ty
      const typing = f?.matches?.('input, textarea') && (!pointer || performance.now() - movedAt > 700)
      if (typing) {
        // follow the end of what's been typed
        const fr = f.getBoundingClientRect()
        tx = fr.left + Math.min(fr.width - 16, 18 + String(f.value || '').length * 10)
        ty = fr.top + fr.height / 2
      } else if (pointer) {
        tx = pointer.x
        ty = pointer.y
      } else return { x: 0, y: 0.25 }
      const dx = tx - ex
      const dy = ty - ey
      const d = Math.hypot(dx, dy) || 1
      const k = Math.min(1, d / 240)
      return { x: (dx / d) * k, y: (dy / d) * k }
    }

    const tick = () => {
      raf = 0
      let moving = false
      cur.forEach((c, i) => {
        const t = aim(i)
        const ease = reduce ? 1 : 0.2
        c.x += (t.x - c.x) * ease
        c.y += (t.y - c.y) * ease
        if (Math.abs(t.x - c.x) + Math.abs(t.y - c.y) > 0.002) moving = true
        const p = pupils.current[i]
        if (!p) return
        // stay inside the lens: its own room each way, a little narrower near the rounded corners
        const room = ROOM[i]
        const y = Math.max(-1, Math.min(1, c.y))
        const narrow = 1 - 0.3 * y * y
        const px = (c.x < 0 ? Math.max(-1, c.x) * room.l : Math.min(1, c.x) * room.r) * narrow
        const py = y < 0 ? y * room.u : y * room.d
        p.style.translate = `${((px / PUPIL) * 100).toFixed(2)}% ${((py / PUPIL) * 100).toFixed(2)}%`
      })
      if (moving) raf = requestAnimationFrame(tick)
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onMove = (e) => {
      pointer = { x: e.clientX, y: e.clientY }
      movedAt = performance.now()
      kick()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })
    document.addEventListener('focusin', kick)
    document.addEventListener('focusout', kick)
    document.addEventListener('input', kick)
    window.addEventListener('resize', kick)
    kick()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      document.removeEventListener('focusin', kick)
      document.removeEventListener('focusout', kick)
      document.removeEventListener('input', kick)
      window.removeEventListener('resize', kick)
    }
  }, [])

  return (
    <div className="lp">
      <RoleRows />
      {say && (
        <p className="lp-say" key={say}>
          {say}
        </p>
      )}
      <div className="lp-head" ref={head} aria-hidden="true">
        <img src="/lufy-head-eyeless.webp" alt="" width={IMG_W} height={IMG_H} draggable="false" />
        {EYES.map(([x, y], i) => (
          <span
            key={i}
            className="lp-eye"
            style={{
              left: `${((x - PUPIL / 2) / IMG_W) * 100}%`,
              top: `${((y - PUPIL / 2) / IMG_H) * 100}%`,
              width: `${(PUPIL / IMG_W) * 100}%`,
            }}
          >
            <i ref={(n) => (pupils.current[i] = n)} />
          </span>
        ))}
      </div>
    </div>
  )
}
