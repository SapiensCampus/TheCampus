import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchVotingTimes } from '../lib/api'
import { ROLES } from '../lib/roles'
import { phaseAt, timeLeft } from '../lib/voting'
import { track } from '../lib/analytics'
import { Arrow } from '../screens/landing/icons'
import './vote-banner.css'

const HIDE_KEY = 'sapiens-vote-banner-hidden'
const wasHidden = () => {
  try {
    return sessionStorage.getItem(HIDE_KEY) === '1'
  } catch {
    return false
  }
}

const TURN_MS = 3400
const COUNT = ROLES.length

/** Floats at the bottom of the home page until voting closes. Closing it hides it for this visit. */
export default function VoteBanner() {
  const [times, setTimes] = useState(null)
  const [hidden, setHidden] = useState(wasHidden)
  const [at, setAt] = useState(Date.now)

  useEffect(() => {
    if (hidden) return undefined
    fetchVotingTimes().then(setTimes).catch(() => {}) // no times, no banner
    const tick = setInterval(() => setAt(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [hidden])

  const phase = times && phaseAt(times, at)
  if (hidden || !phase || phase === 'closed') return null

  function hide() {
    setHidden(true)
    try {
      sessionStorage.setItem(HIDE_KEY, '1')
    } catch {
      // private mode: it comes back on the next load
    }
  }

  const open = phase === 'open'
  return (
    <Ticket>
      <div className="vb-stub">
        <div className="vb-time" role="timer">
          <span>{open ? 'Closes in' : 'Opens in'}</span>
          <b>
            {timeLeft(Date.parse(open ? times.closesAt : times.opensAt) - at).map(([value, unit]) => (
              <span key={unit}>{String(value).padStart(2, '0')}<small>{unit[0]}</small></span>
            ))}
          </b>
        </div>
        <Link to="/vote" className="nb-btn yellow sm" onClick={() => track('vote_banner_click', { phase })}>
          {open ? 'Vote now' : 'See nominees'} <Arrow />
        </Link>
      </div>
      <button type="button" className="vb-close" onClick={hide} aria-label="Hide the voting banner">
        <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden="true">
          <path d="M3 3l12 12M15 3L3 15" />
        </svg>
      </button>
    </Ticket>
  )
}

/** Where a medal stands, `d` places round the ring from the front: 0 is the front, 3 is right behind it. */
function place(d) {
  const angle = (d / COUNT) * Math.PI * 2
  const near = (Math.cos(angle) + 1) / 2
  return { '--x': Math.sin(angle).toFixed(3), '--s': (0.36 + near ** 1.6 * 0.64).toFixed(3), '--lit': (0.45 + near * 0.55).toFixed(2), zIndex: Math.round(near * 10) }
}

/** A small awards stage: six medals ride round a ring, and the one at the front sets the name and the lights. */
function Ticket({ children }) {
  const [active, setActive] = useState(0)
  const [still, setStill] = useState(false) // paused while pointed at or focused
  const ring = useRef(null)
  const role = ROLES[active]

  useEffect(() => {
    if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const next = setInterval(() => setActive((a) => (a + 1) % COUNT), TURN_MS)
    return () => clearInterval(next)
  }, [still])

  // the medal arriving at the front spins once
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    ring.current?.children[active]?.firstChild.animate([{ transform: 'rotateY(-360deg)' }, { transform: 'rotateY(0deg)' }], {
      duration: 1300, easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    })
  }, [active])

  return (
    <aside
      className={`vb is-${role.id}`}
      aria-label="Sapiens Awards voting"
      onMouseEnter={() => setStill(true)}
      onMouseLeave={() => setStill(false)}
      onFocus={() => setStill(true)}
      onBlur={() => setStill(false)}
    >
      <div className="vb-stage" aria-hidden="true">
        <span className="vb-beam" />
        <span className="vb-floor" />
        <span className="vb-stars" />
      </div>
      <div className="vb-main">
        <span className="vb-ring" ref={ring} aria-hidden="true">
          {ROLES.map((r, i) => (
            <span key={r.id} className="vb-medal" style={place((i - active + COUNT) % COUNT)}>
              <img src={`/campus/coins/${r.id}.webp`} alt="" />
            </span>
          ))}
        </span>
        <p className="vb-text">
          <span>Sapiens Awards 2026 Voting</span>
          <strong>Best <span className="vb-word" key={role.id}>{role.name.slice(0, -1)}</span></strong>
        </p>
      </div>
      {children}
    </aside>
  )
}
