import { Suspense, lazy, useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { fetchNominations, saveNomination } from '../lib/api'
import { ROLES, awardTitle } from '../lib/roles'
import { AWARD_YEAR, MEDALS } from '../lib/medals'
import { useSession } from '../lib/session'
import CampusShell from '../components/CampusShell'
import { Arrow } from './landing/icons'
import AwardStage from '../components/AwardStage'

// loads apart from the rest of the app, because Three.js comes with it
const MedalCarousel = lazy(() => import('../components/ui/MedalCarousel').catch(() => ({ default: () => <div className="mc" /> })))

const VoteLink = () => <Link to="/vote" className="cp-soon">See the voting</Link>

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

/** The six awards on the medal stage. Pick one to see it and nominate yourself. Your own role is picked first. */
export function Awards() {
  const [mine] = useMine()
  const ownRole = useSession().profile?.selectedRole?.id
  const [roleId, setRoleId] = useState(() => (ROLES.some((r) => r.id === ownRole) ? ownRole : ROLES[0].id))
  const nom = mine?.[roleId]
  const st = nom && statusOf(nom)
  const step = !st || st === 'rejected' ? 0 : st === 'pending' ? 1 : 2

  return (
    <CampusShell night wide back={['/campus', 'Campus']}>
      <AwardStage
        roleId={roleId}
        onPick={setRoleId}
        note={
          st && (
            <div className={`cp-status st-${st}`} role="status">
              <strong>{STATUS[st].title}</strong>
              <p>{STATUS[st].text}</p>
            </div>
          )
        }
        mark={(id) => mine?.[id] && <i className={`aw-dot st-${statusOf(mine[id])}`} role="img" aria-label={STATUS[statusOf(mine[id])].chip} />}
        aside={
          <div className="vt-status">
            <ol className="vt-steps" aria-label="How the awards work">
              {['Nominate yourself', 'The team reviews it', 'Everyone votes'].map((text, i) => (
                <li key={text} className={i === step ? 'is-now' : ''} aria-current={i === step ? 'step' : undefined}>{text}<b>{i + 1}</b></li>
              ))}
            </ol>
            <div className="vt-acts">
              <Link to="/vote" className="cp-cta light">See the voting</Link>
              <Link to={`/campus/awards/${roleId}`} className="cp-cta">{nom ? 'Edit nomination' : 'Nominate yourself'} <Arrow /></Link>
            </div>
          </div>
        }
      />
    </CampusShell>
  )
}

/** One award: the medal, how it works and the self-nomination form. */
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
    <CampusShell night back={['/campus/awards', 'all awards']}>
      <div className={`an r-${role.id}`}>
        <section className="an-award" aria-label={awardTitle(role)}>
          <div className="aw-stage-col an-stage">
            <Suspense fallback={<div className="mc" />}>
              <MedalCarousel medals={[medal]} active={0} onPick={() => {}} back={String(AWARD_YEAR)} celebrate={sent ? 1 : 0} />
            </Suspense>
          </div>
          <div className="an-about">
            <p className="aw-kicker">Student of the Year {AWARD_YEAR}</p>
            <h1>{name}<small>of the Year</small></h1>
            <p className="aw-text">{role.text}</p>
            <ol className="an-steps" aria-label="How it works">
              <li className={saved || sent ? 'is-done' : 'is-now'}><b>{saved || sent ? '✓' : '1'}</b>Nominate yourself</li>
              <li className={st === 'approved' ? 'is-done' : saved || sent ? 'is-now' : ''}><b>{st === 'approved' ? '✓' : '2'}</b>The team reviews it</li>
              <li className="is-soon"><b>3</b>Voting <VoteLink /></li>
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
            <button type="submit" className="cp-cta an-submit" disabled={busy || !mine} aria-busy={Boolean(busy)}>
              {busy ? 'Saving…' : saved ? 'Update nomination' : 'Nominate me'} <Arrow />
            </button>
            <p className="an-foot">The campus team reviews every nomination.</p>
          </form>
        )}
      </div>
    </CampusShell>
  )
}
