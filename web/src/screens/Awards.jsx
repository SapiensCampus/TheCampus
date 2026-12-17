import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { fetchNominations, saveNomination } from '../lib/api'
import { ROLES, awardTitle } from '../lib/roles'
import { mascotFor } from '../lib/roleAvatars'
import { useSession } from '../lib/session'
import CampusShell from '../components/CampusShell'
import { Arrow } from './landing/icons'
import MedalCarousel from '../components/ui/MedalCarousel'

const Soon = () => <span className="cp-soon">Voting opens soon</span>

// What the student sees for each review status. Only approved nominations will go to voting.
const STATUS = {
  pending: { chip: 'In review', title: 'In review', text: 'The campus team is checking your nomination.' },
  approved: { chip: 'Approved ✓', title: 'Approved ✓', text: 'You’re in. Your nomination goes to voting when it opens.' },
  rejected: { chip: 'Not selected', title: 'Not selected this time', text: 'You can update your link or notes and send it again.' },
}
const statusOf = (n) => (STATUS[n?.status] ? n.status : 'pending')

/** The student's own nominations, by role id. */
function useMine() {
  const [mine, setMine] = useState(null)
  useEffect(() => {
    fetchNominations()
      .then((d) => setMine(Object.fromEntries(d.nominations.map((n) => [n.roleId, n]))))
      .catch(() => setMine({}))
  }, [])
  return [mine, setMine]
}

// Student of the Year runs per year; the back of each medal carries it.
const AWARD_YEAR = 2026

// Each award's medal: a polished rim, a darker body and the glow behind it, in the role's colours.
const METALS = {
  builders: { rim: '#f4d27a', face: '#b88a2a', glow: '#ffc940' },
  hackers: { rim: '#bfe4ff', face: '#4f87b0', glow: '#6cc4ff' },
  creators: { rim: '#ffb9a3', face: '#c0664c', glow: '#ff8a65' },
  connectors: { rim: '#c6f0a8', face: '#5e9a43', glow: '#7ee05a' },
  leaders: { rim: '#ffc0da', face: '#b8527e', glow: '#ff7fb5' },
  planners: { rim: '#ffd79a', face: '#b97c2c', glow: '#ffb347' },
}
const MEDALS = ROLES.map((r) => ({ id: r.id, image: mascotFor(r.id), metal: METALS[r.id] }))

/** Six awards as a ring of 3D medals. Pick one to see the award and nominate yourself. Your own role starts at the front. */
export function Awards() {
  const [mine] = useMine()
  const ownRole = useSession().profile?.selectedRole?.id
  const [active, setActive] = useState(() => Math.max(0, ROLES.findIndex((r) => r.id === ownRole)))
  const role = ROLES[active]
  const nom = mine?.[role.id]
  const st = nom && statusOf(nom)

  function onKeys(e) {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (active + dir + ROLES.length) % ROLES.length
    setActive(next)
    e.currentTarget.querySelectorAll('[role="radio"]')[next]?.focus()
  }

  return (
    <CampusShell back={['/campus', 'Campus']}>
      <header className="cp-head aw-head">
        <div>
          <h1>Student of the <span className="ln-hand-em ln-tagword ln-tagword--y">Year</span></h1>
          <p className="ln-lead">Six roles, six medals. Nominate yourself with a link to your work and a few words on why.</p>
        </div>
        <ol className="aw-steps" aria-label="How the awards work">
          <li><b>1</b>Nominate yourself</li>
          <li><b>2</b>The team reviews it</li>
          <li className="is-soon"><b>3</b>Voting <Soon /></li>
        </ol>
      </header>

      <section className="aw-show" aria-label="The six awards">
        <div className="aw-stage-col">
          <MedalCarousel medals={MEDALS} active={active} onPick={setActive} back={String(AWARD_YEAR)} />
          <div className="aw-picks" role="radiogroup" aria-label="Pick an award" onKeyDown={onKeys}>
            {ROLES.map((r, i) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={i === active}
                tabIndex={i === active ? 0 : -1}
                className={`aw-pick r-${r.id}`}
                onClick={() => setActive(i)}
              >
                <img src={mascotFor(r.id)} alt="" />
                <span>{r.name}</span>
                {mine?.[r.id] && <i className={`aw-dot st-${statusOf(mine[r.id])}`} aria-label={STATUS[statusOf(mine[r.id])].chip} />}
              </button>
            ))}
          </div>
        </div>

        <article className={`aw-detail r-${role.id}`} aria-live="polite" key={role.id}>
          <p className="aw-kicker">No. {String(active + 1).padStart(2, '0')}{role.id === ownRole ? ' · Your role' : ''}</p>
          <h2>Best {role.name.slice(0, -1)}<small>of the Year {AWARD_YEAR}</small></h2>
          <p className="aw-text">{role.text}</p>
          {st ? (
            <div className={`cp-status st-${st}`} role="status">
              <strong>{STATUS[st].title}</strong>
              <p>{STATUS[st].text}</p>
            </div>
          ) : (
            <p className="aw-note">Share a link to your work and a few lines on why you. The campus team reviews every nomination.</p>
          )}
          <p className="cp-chips"><Soon /></p>
          <Link to={`/campus/awards/${role.id}`} className={`cp-cta aw-go${nom ? ' light' : ''}`}>
            {nom ? 'Edit nomination' : `Nominate yourself`} <Arrow />
          </Link>
        </article>
      </section>
    </CampusShell>
  )
}

/** One award: voting placeholder and the self-nomination form. */
export function AwardNominate() {
  const { roleId } = useParams()
  const role = ROLES.find((r) => r.id === roleId)
  const [mine, setMine] = useMine()
  const [link, setLink] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const saved = mine?.[roleId]

  // Start the form from an earlier nomination, once it has loaded.
  useEffect(() => {
    if (saved) {
      setLink(saved.link)
      setNotes(saved.notes)
    }
  }, [saved])

  if (!role) return <Navigate to="/campus/awards" replace />

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { nomination } = await saveNomination({ roleId, link, notes })
      setMine((m) => ({ ...m, [roleId]: nomination }))
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const st = saved && statusOf(saved)
  const medal = MEDALS.find((m) => m.id === role.id)
  const name = `Best ${role.name.slice(0, -1)}`

  return (
    <CampusShell back={['/campus/awards', 'all awards']}>
      <div className={`an r-${role.id}`}>
        <section className="an-award" aria-label={awardTitle(role)}>
          <div className="aw-stage-col an-stage">
            <MedalCarousel medals={[medal]} active={0} onPick={() => {}} back={String(AWARD_YEAR)} celebrate={sent ? 1 : 0} />
          </div>
          <div className="an-about">
            <p className="aw-kicker">Student of the Year {AWARD_YEAR}</p>
            <h1>{name}<small>of the Year</small></h1>
            <p className="aw-text">{role.text}</p>
            <ol className="an-steps" aria-label="How it works">
              <li className={saved || sent ? 'is-done' : 'is-now'}><b>{saved || sent ? '✓' : '1'}</b>Nominate yourself</li>
              <li className={st === 'approved' ? 'is-done' : saved || sent ? 'is-now' : ''}><b>{st === 'approved' ? '✓' : '2'}</b>The team reviews it</li>
              <li className="is-soon"><b>3</b>Voting <Soon /></li>
            </ol>
          </div>
        </section>

        {sent ? (
          <section className="cp-panel an-panel an-sent" role="status">
            <p className="aw-kicker">Nomination sent</p>
            <h2>You’re nominated!</h2>
            <p className="an-sub">The campus team will review it. Approved nominations go to voting when it opens.</p>
            <div className="cp-status st-pending">
              <strong>{STATUS.pending.title}</strong>
              <p>{STATUS.pending.text}</p>
            </div>
            <div className="an-actions">
              <Link to="/campus/awards" className="cp-cta an-submit">See all awards <Arrow /></Link>
              <button type="button" className="cp-cta light" onClick={() => setSent(false)}>Edit nomination</button>
            </div>
          </section>
        ) : (
          <form className="cp-panel cp-form an-panel" onSubmit={submit}>
            <div className="an-head">
              <h2>{saved ? 'Your nomination' : 'Nominate yourself'}</h2>
              <p className="an-sub">{saved ? 'Change your link or notes any time.' : 'Takes a minute. You can change it later.'}</p>
            </div>
            {st && (
              <div className={`cp-status st-${st}`} role="status">
                <strong>{STATUS[st].title}</strong>
                <p>
                  {STATUS[st].text}
                  {st === 'approved' && ' Changing it sends it back for review.'}
                </p>
              </div>
            )}
            <label className="an-field">
              <span><b>1</b>Link to your work or proof</span>
              <input
                type="url"
                required
                maxLength={300}
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://github.com/you"
              />
              <small>LinkedIn, GitHub, Behance, Instagram, a project demo or a certificate.</small>
            </label>
            <label className="an-field">
              <span><b>2</b>Why you?</span>
              <textarea
                required
                rows={6}
                minLength={10}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tell us what you made or did, in a few lines."
              />
              <span className="an-count" aria-hidden="true">
                <i style={{ width: `${(notes.length / 500) * 100}%` }} />
              </span>
              <small className="an-num">{notes.length}/500</small>
            </label>
            {error && <p className="cp-error" role="alert">{error}</p>}
            <button type="submit" className="cp-cta an-submit" disabled={busy || !mine}>
              {busy ? 'Saving…' : saved ? 'Update nomination' : 'Nominate me'} <Arrow />
            </button>
            <p className="an-foot">The campus team reviews every nomination.</p>
          </form>
        )}
      </div>
    </CampusShell>
  )
}
