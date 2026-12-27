import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useProgram } from '../lib/program'
import { pickedRole, clearNext, useSession } from '../lib/session'
import { roleName } from '../lib/format'
import { ROLES } from '../lib/roles'
import { mascotFor } from '../lib/roleAvatars'
import CampusShell from '../components/CampusShell'
import IkigaiInvite from '../components/IkigaiInvite'
import { Arrow } from './landing/icons'

/**
 * Pick or change a role inside the campus, laid out like a character select:
 * the six roles as a roster, the one in focus large on a stage with a single choose button.
 */
export default function Role() {
  const { profile, pack, chooseRole, go } = useSession()
  const { data, error: loadError } = useProgram()
  const from = useLocation().state?.from || '/campus'
  const current = profile.selectedRole?.id || ''
  // a role chosen on /discover before signing in, waiting to be confirmed
  const [picked] = useState(pickedRole)
  const suggested = (profile.roles || []).map((r) => r.id)
  const [focus, setFocus] = useState(picked || current || suggested[0] || ROLES[0].id)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  useEffect(clearNext, [])
  const picker = useRef(null)
  // Bring the roster and the card fully into view under the floating nav.
  function show(id) {
    setFocus(id)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    picker.current?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
  }
  // While a program holds the student, only its role can be chosen.
  const lock = data?.lock
  const checking = Boolean(current) && !data && !loadError
  const tag = (id) =>
    current === id ? 'Your role' : picked === id ? 'Your pick' : suggested[0] === id ? 'Quiz match' : ''

  const role = ROLES.find((r) => r.id === focus) || ROLES[0]
  const skillsOf = (id) => Object.values(pack?.roleMap || {}).find((r) => r.id === id)?.skills || []
  const isCurrent = role.id === current
  const locked = Boolean(lock && role.id !== lock.roleId)

  async function choose() {
    if (isCurrent) return go(from)
    setBusy(role.id)
    setError('')
    try {
      await chooseRole(role.id, from)
    } catch (err) {
      setError(err.message)
      setBusy('')
    }
  }

  return (
    <CampusShell back={[from, from === '/me' ? 'your profile' : 'Campus']}>
      <header className="cp-head rp-head">
        <div>
          <h1>{current ? 'Change your' : 'Pick your'} <span className="ln-hand-em ln-tagword ln-tagword--y">role</span></h1>
          <p className="ln-lead">
            {lock
              ? `You’re in ${lock.title || 'a program'} as a ${roleName(lock.roleId)} learner. You can switch once it ends.`
              : 'Tap a role to see what it’s like. You can switch until you join a program.'}
          </p>
        </div>
        {!lock && !checking && <IkigaiInvite retake={profile.hasAnswers} onClick={() => go('/start/intro')} />}
      </header>

      {error && <p className="cp-error" role="alert">{error}</p>}

      <div className="rp" ref={picker}>
        <ul className="rp-roster" aria-label="Roles">
          {ROLES.map((r) => {
            const note = tag(r.id)
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className={`rp-pick r-${r.id}`}
                  aria-pressed={r.id === focus}
                  onClick={() => show(r.id)}
                >
                  <img src={mascotFor(r.id)} alt="" width="64" height="64" />
                  <span className="rp-pick-name">{r.name}</span>
                  <span className="rp-pick-type">{r.type}</span>
                  {note && <span className="rp-sticker">{note}</span>}
                </button>
              </li>
            )
          })}
        </ul>

        <section className={`rp-stage r-${role.id}`} aria-live="polite" aria-labelledby={`rp-name-${role.id}`}>
          <div className="rp-panels">
            {ROLES.map((r) => {
              const shown = r.id === role.id
              const skills = skillsOf(r.id)
              return (
                <div key={r.id} className={`rp-panel r-${r.id}${shown ? ' is-shown' : ''}`} inert={!shown}>
                  <div className="rp-stage-top">
                    <img className="rp-hero" src={mascotFor(r.id)} alt="" width="180" height="180" />
                    <div>
                      <p className="rp-type"><b>{r.type[0]}</b> {r.type}</p>
                      <h2 id={`rp-name-${r.id}`}>{r.name}</h2>
                      <p className="rp-what">{r.text}</p>
                    </div>
                    {tag(r.id) && <span className="rp-sticker rp-sticker-lg">{tag(r.id)}</span>}
                  </div>

                  <div className="rp-stage-body">
                    <div className="rp-facts">
                      <div>
                        <h3>How you learn</h3>
                        <p>{r.train}</p>
                      </div>
                      <div>
                        <h3>Where it leads</h3>
                        <p>{r.careers}</p>
                      </div>
                    </div>
                    <div className="rp-chips">
                      <div>
                        <h3>Jobs it can lead to</h3>
                        <ul>{r.jobs.map((j) => <li key={j}>{j}</li>)}</ul>
                      </div>
                      {skills.length > 0 && (
                        <div>
                          <h3>Skills you’ll need</h3>
                          <ul className="rp-skills">{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="rp-stage-foot">
            <button
              type="button"
              className={`rp-choose${isCurrent ? ' is-current' : ''}`}
              disabled={Boolean(busy) || checking || locked} aria-busy={Boolean(busy)}
              onClick={choose}
            >
              <img key={role.id} className="rp-choose-pal" src={mascotFor(role.id)} alt="" width="56" height="56" />
              <span className="rp-choose-text">
                <b>{busy ? 'Saving…' : isCurrent ? `You’re a ${role.name.replace(/s$/, '')}` : `Choose ${role.name}`}</b>
                <small>
                  {isCurrent ? `Back to ${from === '/me' ? 'your profile' : 'Campus'}` : 'You can switch until you join a program'}
                </small>
              </span>
              <span className="rp-choose-go" aria-hidden="true">
                <span><Arrow /><Arrow /></span>
              </span>
            </button>
            {locked && <p className="rp-foot-note">Locked while you’re in {lock.title || 'a program'}.</p>}
          </div>
        </section>
      </div>
    </CampusShell>
  )
}
