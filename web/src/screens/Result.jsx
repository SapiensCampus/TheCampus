import { useEffect, useState } from 'react'
import { useSession } from '../lib/session'
import { ROLES } from '../lib/roles'
import { mascotFor } from '../lib/roleAvatars'
import { QUESTIONS_PER_AREA, scoreAnswers } from '../lib/scoring'
import { trackOnce } from '../lib/analytics'
import { MentorshipFaq, useMentorship } from '../components/Mentorship'
import CampusShell from '../components/CampusShell'
import RoleCards from '../components/RoleCards'
import './result.css'

/** Role reveal: the quiz's matches on the same cards as everywhere else, the other roles one tap away. */
export default function Result() {
  const s = useSession()
  const mentorship = useMentorship()
  const { roleProfile, confirmingRole, error, quiz, answers, pack } = s
  const [all, setAll] = useState(false)
  const [choosing, setChoosing] = useState('')

  useEffect(() => {
    if (!roleProfile) return
    const roleKey = roleProfile.roles.map((r) => r.id || r.name).join('|')
    trackOnce(`results_view:${roleKey}`, 'results_view', {
      role_count: roleProfile.roles.length,
      roles: roleProfile.roles.map((r) => r.name).join(','),
    })
  }, [roleProfile])

  // Opened without a finished quiz: send them where they belong.
  useEffect(() => {
    if (!roleProfile && s.authChecked && !s.loading) s.go(s.profile ? s.homeFor(s.profile) : '/', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleProfile])
  if (!roleProfile) return null

  const matched = roleProfile.roles.map((r) => r.id)
  const others = ROLES.map((r) => r.id).filter((id) => !matched.includes(id))
  const why = (id) => {
    const area = roleProfile.roles.find((r) => r.id === id)?.key
    const loved = area ? (quiz || []).filter((q) => q.area === area && answers?.[q.id] === 2).slice(0, 2).map((q) => q.title.replace(/\.$/, '')) : []
    return loved.length ? `Because you said “I’d love it” to: ${loved.join('; ')}.` : ''
  }

  // The full six-way mix, when this visit has the answers behind it (a saved profile doesn't).
  const finished = quiz?.length > 0 && quiz.every((q) => answers?.[q.id] !== undefined)
  const mix = finished
    ? Object.entries(scoreAnswers(quiz, answers))
        .map(([area, score]) => ({ role: ROLES.find((r) => r.id === pack?.roleMap?.[area]?.id), share: score / (QUESTIONS_PER_AREA * 2) }))
        .filter((m) => m.role)
        .sort((a, b) => b.share - a.share)
    : []
  const names = roleProfile.roles.map((r) => r.name)

  return (
    <CampusShell
      band={<>
        <h2 className="cp-way-h">What’s next: {mentorship.name}</h2>
        <p className="ln-lead">{mentorship.tagline}</p>
        <MentorshipFaq />
      </>}
    >
      <div className={`rs-top${mix.length ? ' has-mix' : ''}`}>
        <header className="rs-hero">
          <span className="rs-confetti" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--n': i }} />)}
          </span>
          <div className="rs-faces" aria-hidden="true">
            {matched.map((id) => <img key={id} src={mascotFor(id)} alt="" width="320" height="320" />)}
          </div>
          <p className="rs-eyebrow">{matched.length === 2 ? 'You’re a blend of' : 'You’re one of the'}</p>
          <h1>
            {names.map((name, i) => (
              <span key={name}>{i > 0 && <em>+</em>}<mark>{name}</mark></span>
            ))}
          </h1>
          <p className="rs-lead">
            {matched.length === 2
              ? 'Pick the one you want to try first. You can switch until you join a program.'
              : 'Here’s where your curiosity points. You can switch until you join a program.'}
          </p>
          <button type="button" className="rs-again" onClick={() => s.go('/start/intro')}>Take the quiz again</button>
        </header>

        {mix.length > 0 && (
          <section className="rs-mix" aria-labelledby="rs-mix-h">
            <h2 id="rs-mix-h">Your interest mix</h2>
            <ul>
              {mix.map(({ role, share }, i) => (
                <li key={role.id} className={matched.includes(role.id) ? 'is-match' : ''} style={{ '--i': i }}>
                  <span>{role.name}</span>
                  <span className="rs-track" aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></span>
                  <b>{Math.round(share * 100)}%</b>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {error && <p className="cp-error" role="alert">{error}</p>}
      <RoleCards
        only={all ? [...matched, ...others] : matched}
        tag={(id) => (matched.includes(id) ? 'Your match' : '')}
        why={why}
        action={({ id, name }) => (
          <button
            type="button"
            className="ln-btn rs-choose"
            disabled={confirmingRole} aria-busy={Boolean(confirmingRole)}
            onClick={() => {
              setChoosing(id)
              s.confirmSelectedRole(id)
            }}
          >
            {confirmingRole && choosing === id ? 'Saving…' : `Choose ${name}`}
          </button>
        )}
      />
      {!all && (
        <p className="cp-foot">
          <button type="button" onClick={() => setAll(true)}>See all six roles</button>
        </p>
      )}
    </CampusShell>
  )
}
