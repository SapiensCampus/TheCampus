import { useCallback, useEffect, useRef, useState } from 'react'

// Footer mini-game: Lufy hops over bugs and deadlines. Best score stays in this browser.
const H = 200
const GROUND = 36
const SIZE = 46
const GRAVITY = 2600
const JUMP = 860
const BEST_KEY = 'lufy-runner-best'
const OBSTACLES = [
  { label: 'BUG', w: 34, h: 34, fill: '#ffc0b6' },
  { label: 'DUE', w: 30, h: 52, fill: '#b6eaff' },
  { label: '404', w: 46, h: 30, fill: '#d2ffb6' },
]

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

export default function LufyRunner() {
  const canvasRef = useRef(null)
  const wrapRef = useRef(null)
  const game = useRef(null)
  const [mode, setMode] = useState('idle') // idle | run | over
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(readBest)

  const draw = useCallback(() => {
    const c = canvasRef.current
    const g = game.current
    if (!c || !g) return
    const ctx = c.getContext('2d')
    const W = g.w
    ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)

    // dotted backdrop scrolls slowly
    ctx.fillStyle = '#fffdf71f'
    const off = (g.dist * 0.25) % 24
    for (let x = -off; x < W; x += 24) for (let y = 12; y < H - GROUND; y += 24) ctx.fillRect(x, y, 2, 2)

    // ground
    ctx.strokeStyle = '#fffdf7'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, H - GROUND + 0.5)
    ctx.lineTo(W, H - GROUND + 0.5)
    ctx.stroke()
    ctx.fillStyle = '#fffdf74d'
    const goff = g.dist % 40
    for (let x = -goff; x < W; x += 40) ctx.fillRect(x, H - GROUND + 10, 14, 2)

    // obstacles
    ctx.font = '800 11px Figtree, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const o of g.obs) {
      const y = H - GROUND - o.h
      ctx.fillStyle = '#141414'
      ctx.beginPath()
      ctx.roundRect(o.x, y, o.w, o.h, 8)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = o.fill
      ctx.fillText(o.label, o.x + o.w / 2, y + o.h / 2)
    }

    // Lufy, squashed a touch on landing
    const ly = H - GROUND - SIZE - g.y
    const squash = g.y === 0 && g.mode === 'run' ? 1 + Math.sin(g.dist / 9) * 0.04 : 1
    if (g.img?.complete) {
      ctx.save()
      ctx.translate(60 + SIZE / 2, ly + SIZE)
      ctx.rotate(g.y > 0 ? -0.18 : 0)
      ctx.scale(1 / squash, squash)
      ctx.drawImage(g.img, -SIZE / 2, -SIZE, SIZE, SIZE)
      ctx.restore()
    } else {
      ctx.fillStyle = '#ffd966'
      ctx.fillRect(60, ly, SIZE, SIZE)
    }
  }, [])

  const resize = useCallback(() => {
    const c = canvasRef.current
    const wrap = wrapRef.current
    if (!c || !wrap || !game.current) return
    const w = wrap.clientWidth
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    c.width = w * dpr
    c.height = H * dpr
    c.style.width = `${w}px`
    c.style.height = `${H}px`
    game.current.w = w
    game.current.dpr = dpr
    draw()
  }, [draw])

  useEffect(() => {
    const img = new Image()
    img.src = '/lufy-icon.webp'
    game.current = { mode: 'idle', y: 0, vy: 0, obs: [], dist: 0, speed: 340, next: 0, last: 0, raf: 0, w: 320, dpr: 1, img, visible: true }
    img.onload = draw
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrapRef.current)
    const io = new IntersectionObserver(([e]) => {
      game.current.visible = e.isIntersecting
    })
    io.observe(wrapRef.current)
    const onHide = () => {
      if (document.hidden && game.current.mode === 'run') game.current.last = 0
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      cancelAnimationFrame(game.current.raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [draw, resize])

  const tick = useCallback(
    (t) => {
      const g = game.current
      if (g.mode !== 'run') return
      if (!g.visible || document.hidden) {
        g.last = 0
        g.raf = requestAnimationFrame(tick)
        return
      }
      const dt = g.last ? Math.min((t - g.last) / 1000, 1 / 30) : 0
      g.last = t
      g.speed += dt * 9
      const step = g.speed * dt
      g.dist += step

      // jump physics
      if (g.y > 0 || g.vy > 0) {
        g.vy -= GRAVITY * dt
        g.y = Math.max(0, g.y + g.vy * dt)
        if (g.y === 0) g.vy = 0
      }

      // obstacles
      for (const o of g.obs) o.x -= step
      g.obs = g.obs.filter((o) => o.x + o.w > -10)
      g.next -= step
      if (g.next <= 0) {
        const kind = OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)]
        g.obs.push({ ...kind, x: g.w + 10 })
        g.next = 240 + Math.random() * 260 + g.speed * 0.25
      }

      // collision, with a forgiving margin
      const lx = 60 + 8
      const lw = SIZE - 16
      const lb = H - GROUND - g.y
      const lt = lb - SIZE + 10
      const hit = g.obs.some((o) => {
        const ot = H - GROUND - o.h
        return lx < o.x + o.w - 4 && lx + lw > o.x + 4 && lb > ot + 4 && lt < H - GROUND
      })

      const s = Math.floor(g.dist / 12)
      setScore(s)
      draw()
      if (hit) {
        g.mode = 'over'
        setMode('over')
        setBest((b) => {
          const nb = Math.max(b, s)
          try {
            localStorage.setItem(BEST_KEY, String(nb))
          } catch {
            /* storage blocked: keep the best for this visit only */
          }
          return nb
        })
        return
      }
      g.raf = requestAnimationFrame(tick)
    },
    [draw],
  )

  const start = useCallback(() => {
    const g = game.current
    Object.assign(g, { mode: 'run', y: 0, vy: 0, obs: [], dist: 0, speed: 340, next: 260, last: 0 })
    setScore(0)
    setMode('run')
    cancelAnimationFrame(g.raf)
    g.raf = requestAnimationFrame(tick)
    canvasRef.current?.focus({ preventScroll: true })
  }, [tick])

  const jump = useCallback(() => {
    const g = game.current
    if (g.mode !== 'run') return start()
    if (g.y === 0) g.vy = JUMP
  }, [start])

  const onKey = (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'Enter') {
      e.preventDefault()
      jump()
    }
  }

  return (
    <div className="ln-game">
      <div className="ln-game-head">
        <p className="ln-game-title">Lufy vs. the deadlines</p>
        <p className="ln-game-score" aria-live="off">
          <span>{String(score).padStart(4, '0')}</span>
          <span>Best {String(best).padStart(4, '0')}</span>
        </p>
      </div>
      <div className="ln-game-stage" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label="Mini game: Lufy runs and jumps over bugs and deadlines. Press space or tap to jump."
          onPointerDown={(e) => {
            e.preventDefault()
            jump()
          }}
          onKeyDown={onKey}
        />
        {mode !== 'run' && (
          <div className="ln-game-overlay">
            <p>{mode === 'over' ? `Caught by a deadline at ${score}.` : 'Space or tap to jump.'}</p>
            <button type="button" className="ln-btn yellow sm" onClick={start}>
              {mode === 'over' ? 'Play again' : 'Play'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
