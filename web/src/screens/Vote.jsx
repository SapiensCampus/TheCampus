import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { castVote, fetchBallot } from '../lib/api'
import { ROLES, awardTitle } from '../lib/roles'
import { NOMINATIONS_OPEN, isStacked } from '../lib/medals'
import { mascotFor } from '../lib/roleAvatars'
import { clearAfter, setAfter, useSession } from '../lib/session'
import { istTime, phaseAt, timeLeft } from '../lib/voting'
import { track } from '../lib/analytics'
import CampusShell from '../components/CampusShell'
import ProfileWait from '../components/ProfileWait'
import AwardStage from '../components/AwardStage'
import { Arrow, ArrowUpRight } from './landing/icons'

const SEEN_KEY = 'sapiens-vote-seen'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const coin = (id) => `/campus/coins/${id}.webp`

/** Nominees whose LinkedIn this student has opened, kept for the visit so a refresh doesn't lock them again. */
function useSeen() {
  const [seen, setSeen] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(SEEN_KEY)) || []
    } catch {
      return []
    }
  })
  function see(id) {
    if (seen.includes(id)) return
    const next = [...seen, id]
    setSeen(next)
    try {
      sessionStorage.setItem(SEEN_KEY, JSON.stringify(next))
    } catch {
      // private mode: it lasts until the page is reloaded
    }
  }
  return [seen, see]
}

/** Voting needs a campus account: sign in, then the profile questions, then straight back here. */
export default function Vote() {
  const { user, profile, profileReady } = useSession()
  const ready = Boolean(profile?.collegeId && profile?.mobile)
  const waiting = Boolean(user) && !ready && !profileReady
  // set during render, because the redirect below leaves before an effect could run
  if (!waiting && !ready) setAfter('/vote')
  useEffect(() => {
    if (ready) clearAfter()
  }, [ready])
  if (!user) return <Navigate to="/start/signin" replace />
  if (waiting) return <ProfileWait />
  if (!ready) return <Navigate to="/start/profile" replace />
  return <Ballot />
}

function Clock({ to, at }) {
  return (
    <span className="vt-clock" role="timer">
      {timeLeft(to - at).map(([value, unit]) => (
        <span key={unit}><b>{String(value).padStart(2, '0')}</b>{unit}</span>
      ))}
    </span>
  )
}

function Ballot() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [skew, setSkew] = useState(0) // server clock minus this device's clock
  const [at, setAt] = useState(Date.now)
  const [picked, setPicked] = useState(null)
  const [asking, setAsking] = useState(null)
  const [cheers, setCheers] = useState(0) // bumped when a vote lands
  const list = useRef(null)
  const [seen, see] = useSeen()

  async function load() {
    setError('')
    try {
      const ballot = await fetchBallot()
      setSkew(Date.parse(ballot.now) - Date.now())
      // an API from before one vote per category sends a single `vote`
      setData({ ...ballot, votes: ballot.votes || [ballot.vote].filter(Boolean) })
    } catch (err) {
      setError(err.message)
    }
  }
  useEffect(() => {
    load()
    const tick = setInterval(() => setAt(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [])

  // on phones and upright tablets the medals stay under the thumb all the way down, so a new pick goes back to the top of its list
  function pick(id) {
    setPicked(id)
    if (isStacked() && list.current?.getBoundingClientRect().top < 0) list.current.scrollIntoView({ behavior: 'instant' })
  }

  const now = at + skew
  const phase = data && phaseAt(data, now)
  const votes = data?.votes || []
  const voteIn = (id) => votes.find((v) => v.roleId === id)
  const roleId = picked || ROLES.find((r) => !voteIn(r.id))?.id || ROLES[0].id
  const vote = voteIn(roleId)
  const role = ROLES.find((r) => r.id === roleId)
  const nominees = data?.nominees.filter((n) => n.roleId === roleId) || []
  const mine = vote && data.nominees.find((n) => n.id === vote.nomineeId)
  // the next award still waiting for this student's vote, going round from the one on show
  const spot = ROLES.indexOf(role)
  const next = phase === 'open' && [...ROLES.slice(spot + 1), ...ROLES.slice(0, spot)].find((r) => !voteIn(r.id))

  return (
    <CampusShell night wide back={NOMINATIONS_OPEN ? ['/campus/awards', 'Awards'] : ['/campus', 'Campus']}>
      <AwardStage
        roleId={roleId}
        onPick={pick}
        celebrate={cheers}
        mark={(id) => voteIn(id) && <i className="aw-dot st-approved" role="img" aria-label="Voted" />}
        aside={
          data && (
            <div className="vt-status">
              {vote ? (
                <>
                  <b>Your vote is in</b>
                  <p>{mine ? `${mine.name}, ${awardTitle(role)}` : 'Thanks for voting.'}</p>
                  <p>{votes.length === ROLES.length ? 'You’ve voted in all six awards.' : `You’ve voted in ${votes.length} of ${ROLES.length} awards.`}</p>
                </>
              ) : phase === 'closed' ? (
                <>
                  <b>Voting has closed</b>
                  <p>It ended {istTime(data.closesAt)}.</p>
                </>
              ) : (
                <>
                  <strong>{phase === 'open' ? 'Voting closes in' : 'Voting opens in'}</strong>
                  <Clock at={now} to={Date.parse(phase === 'open' ? data.closesAt : data.opensAt)} />
                  <p>{istTime(data.opensAt)} to {istTime(data.closesAt)}</p>
                </>
              )}
              {vote && next ? (
                <button type="button" className="cp-cta" onClick={() => setPicked(next.id)}>
                  Next: Best {next.name.slice(0, -1)} <Arrow />
                </button>
              ) : (
                <button type="button" className="cp-cta" onClick={() => list.current.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' })}>
                  {phase === 'open' && !vote ? 'Start voting' : 'See the nominees'}
                </button>
              )}
            </div>
          )
        }
      >
        <section className="vt-list" aria-labelledby="vt-h" ref={list}>
          <header>
            <h2 id="vt-h">{awardTitle(role)}</h2>
            {!vote && <p>You get one vote in each of the six awards. Open a nominee’s LinkedIn to unlock their vote button.</p>}
          </header>
          {error ? (
            <div className="cp-panel vt-empty" role="alert">
              <h3>Couldn’t load the nominees</h3>
              <p>{error}</p>
              <button type="button" className="cp-cta" onClick={load}>Try again</button>
            </div>
          ) : !data ? (
            <p className="cp-muted" role="status">Loading the nominees…</p>
          ) : !nominees.length ? (
            <div className="cp-panel vt-empty">
              <h3>Nominees coming soon</h3>
              <p>The team is adding the {role.name.slice(0, -1).toLowerCase()} nominees. Check back before voting opens.</p>
            </div>
          ) : (
            <ul className="vt-grid" key={roleId}>
              {nominees.map((n, i) => (
                <Nominee
                  key={n.id}
                  i={i}
                  n={n}
                  phase={phase}
                  voted={Boolean(vote)}
                  chosen={vote?.nomineeId === n.id}
                  seen={seen.includes(n.id)}
                  onSee={() => {
                    see(n.id)
                    track('vote_linkedin_open', { category: n.roleId })
                  }}
                  onVote={() => setAsking(n)}
                />
              ))}
            </ul>
          )}
        </section>

        {asking && (
          <Confirm
            n={asking}
            onClose={() => setAsking(null)}
            onVoted={(done) => {
              setData((d) => ({ ...d, votes: [...d.votes, done] }))
              setPicked(done.roleId) // stay on this award for its cheer
              setAsking(null)
              window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' })
              setTimeout(() => setCheers((c) => c + 1), 700) // once the medal is back in view
            }}
            onStale={load}
          />
        )}
      </AwardStage>
    </CampusShell>
  )
}

/** Tells the picture where the pointer is, for its lean and light. Straight to CSS, so nothing re-renders. */
function follow(e) {
  if (e.pointerType === 'touch') return
  const card = e.currentTarget.getBoundingClientRect()
  const picture = e.currentTarget.firstElementChild
  const part = (at, size) => Math.min(1, Math.max(0, at / size)).toFixed(3)
  picture.style.setProperty('--px', part(e.clientX - card.left, card.width))
  picture.style.setProperty('--py', part(e.clientY - card.top, picture.offsetHeight))
}

function Nominee({ n, i, phase, voted, chosen, seen, onSee, onVote }) {
  const [broken, setBroken] = useState(false)
  const flat = broken || !n.img
  const canVote = phase === 'open' && !voted
  return (
    <li className={`vt-card${chosen ? ' is-chosen' : ''}`} style={{ '--i': i }} onPointerMove={follow}>
      <div className={`vt-poster${flat ? ' is-flat' : ''}`}>
        <img
          src={flat ? mascotFor(n.roleId) : n.img}
          alt={flat ? '' : n.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
        {chosen && <span className="vt-stamp">Your vote ✓</span>}
      </div>
      <div className="vt-body">
        <h3>{n.name}</h3>
        {n.about && <p>{n.about}</p>}
        {/* auxclick: a middle click opens the profile too */}
        <a className="cp-cta light sm" href={n.linkedin} target="_blank" rel="noreferrer" onClick={onSee} onAuxClick={onSee}>
          View LinkedIn <ArrowUpRight />
          <span className="ln-sr">, {n.name}, opens in a new tab</span>
        </a>
        {canVote && (
          <button key={String(seen)} type="button" className="cp-cta sm vt-vote" disabled={!seen} onClick={onVote}>
            {seen ? 'Vote' : 'View LinkedIn to vote'}<span className="ln-sr"> for {n.name}</span>
          </button>
        )}
      </div>
    </li>
  )
}

/** The vote can't be changed, so ask once before sending it. */
function Confirm({ n, onClose, onVoted, onStale }) {
  const box = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const role = ROLES.find((r) => r.id === n.roleId)
  useEffect(() => {
    box.current?.showModal()
  }, [])

  async function send() {
    setBusy(true)
    setError('')
    try {
      const { vote } = await castVote(n.id)
      track('vote_cast', { category: n.roleId })
      onVoted(vote)
    } catch (err) {
      setError(err.message)
      setBusy(false)
      // the page is out of date: already voted elsewhere, closed, or the nominee was taken off
      if (err.status >= 400 && err.status < 500) onStale()
    }
  }

  return (
    <dialog ref={box} className="vt-ask" aria-labelledby="vt-ask-h" onClose={onClose} onCancel={(e) => busy && e.preventDefault()}>
      <img src={coin(n.roleId)} alt="" width="120" height="120" />
      <h2 id="vt-ask-h">Vote for {n.name}?</h2>
      <p>{awardTitle(role)}. You get one vote in this award, and you can’t change it after this.</p>
      {error && <p className="cp-error" role="alert">{error}</p>}
      <div className="vt-ask-acts">
        <button type="button" className="cp-cta light" disabled={busy} onClick={() => box.current.close()}>Go back</button>
        <button type="button" className="cp-cta" disabled={busy} aria-busy={Boolean(busy)} onClick={send}>{busy ? 'Sending…' : 'Cast my vote'} <Arrow /></button>
      </div>
    </dialog>
  )
}
