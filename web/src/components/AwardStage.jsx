import { Suspense, lazy, useRef } from 'react'
import { AWARD_YEAR, MEDALS } from '../lib/medals'
import { ROLES } from '../lib/roles'
import LightRays from './ui/LightRays'
import '../screens/vote.css'

// The 3D medal brings Three.js with it, so it loads apart from the rest of the app. Opening an awards
// link starts that download at once, alongside sign-in. If it fails, the flat medal shows.
const loadMedal = () => import('./ui/HangingMedal')
const FlatMedal = ({ className, fallback }) => <div className={className} aria-hidden="true"><img src={fallback} alt="" /></div>
const HangingMedal = lazy(() => loadMedal().catch(() => ({ default: FlatMedal })))
if (/^#?\/(vote|awards|campus\/awards)/.test(window.location.hash || window.location.pathname)) loadMedal().catch(() => {})

const coin = (id) => `/campus/coins/${id}.webp`

/**
 * The opening of the awards and voting pages: the picked award's medal on its ribbon under a spotlight, and the six
 * medals to pick from. `note` goes under the award's name, `aside` on the right, `mark` adds a badge to a medal tab.
 */
export default function AwardStage({ roleId, onPick, celebrate = 0, note, aside, mark, children }) {
  const active = ROLES.findIndex((r) => r.id === roleId)
  const role = ROLES[active]

  const step = (dir) => onPick(ROLES[(active + dir + ROLES.length) % ROLES.length].id)

  // on a phone, swipe the medal to see the next one; the screen's edges are left to the browser's own swipe back
  const from = useRef(null)
  function onTouchStart(e) {
    const { clientX: x, clientY: y } = e.touches[0]
    from.current = e.touches.length === 1 && x > 24 && x < window.innerWidth - 24 ? { x, y } : null
  }
  function onTouchEnd(e) {
    if (!from.current) return
    const dx = e.changedTouches[0].clientX - from.current.x
    const dy = e.changedTouches[0].clientY - from.current.y
    from.current = null
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1)
  }

  function onKeys(e) {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (active + dir + ROLES.length) % ROLES.length
    onPick(ROLES[next].id)
    e.currentTarget.querySelectorAll('[role="radio"]')[next]?.focus()
  }

  return (
    <div className={`vt r-${roleId}`}>
      <section className="vt-hero" aria-labelledby="vt-title" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="vt-light" aria-hidden="true">
          <LightRays
            className="vt-rays"
            raysOrigin="top-center"
            raysColor={MEDALS[active].metal.glow}
            raysSpeed={0.6}
            lightSpread={0.5}
            rayLength={1.7}
            glow={0.7}
            haze={0.3}
            intensity={0.8}
            fadeDistance={1.1}
            followMouse
            mouseInfluence={0.12}
          />
        </div>
        <h1 id="vt-title" className="vt-title">Sapiens Awards {AWARD_YEAR}</h1>
        <Suspense fallback={null}>
          <HangingMedal className="vt-medal" medals={MEDALS} active={active} year={String(AWARD_YEAR)} celebrate={celebrate} fallback={coin(roleId)} />
        </Suspense>

        <div className="vt-info">
          <div className="vt-award" aria-live="polite">
            <div key={roleId}>
              <h2>Best <span>{role.name.slice(0, -1)}</span></h2>
              <p>{role.text}</p>
              {note}
            </div>
          </div>
          {aside}
        </div>
      </section>

      <div className="vt-cats" role="radiogroup" aria-label="Pick an award" onKeyDown={onKeys}>
        {ROLES.map((r, i) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={i === active}
            tabIndex={i === active ? 0 : -1}
            className="vt-cat"
            onClick={() => onPick(r.id)}
          >
            <img src={coin(r.id)} alt="" width="64" height="64" />
            <span>{r.name.slice(0, -1)}</span>
            {mark?.(r.id)}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
