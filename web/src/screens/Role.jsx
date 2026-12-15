import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useProgram } from '../lib/program'
import { useSession } from '../lib/session'
import { avatarForRole } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { roleName } from '../lib/format'
import { LufySays } from '../components/Chrome'

/** Six roles to pick from, with one panel showing the picked one. Used after signup and to change role. */
export default function Role() {
  const { pack, profile, chooseRole, go } = useSession()
  const { data, error: loadError } = useProgram()
  const from = useLocation().state?.from
  const current = profile.selectedRole?.id || ''
  const [picked, setPicked] = useState(current)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // While a program holds the student, only its role can be chosen.
  const lock = data?.lock
  const blocked = Boolean(lock && picked !== lock.roleId)
  const checking = Boolean(current) && !data && !loadError
  const suggested = (profile.roles || []).map((r) => r.id)
  const role = ROLES.find((r) => r.id === picked)
  const skills = Object.values(pack?.roleMap || {}).find((r) => r.id === picked)?.skills || []
  const tag = (id) => (current === id ? 'Your role' : suggested.includes(id) ? 'Suggested by your quiz' : '')

  async function submit() {
    if (picked === current) return go(from || '/home')
    setBusy(true)
    setError('')
    try {
      await chooseRole(picked, from)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="onboard role-screen">
      <div className="onboard-top">
        <button type="button" className="lesson-x" onClick={() => go(from || '/campus')} aria-label="Back">
          ←
        </button>
      </div>
      <div className="onboard-body">
        <LufySays>
          {current ? 'Switch your role here.' : 'Pick a role to start.'}
          {!lock && <strong> You can switch roles until you join a program. Once you’re in one, your role stays fixed until it ends.</strong>}
        </LufySays>
        {lock && (
          <div className="notice" role="status">
            <p>
              You’re in {lock.title || 'a program'} as a {roleName(lock.roleId)} learner. You can switch roles once it ends.
            </p>
          </div>
        )}
        <div className="role-picker">
          <ul className="role-tiles">
            {ROLES.map(({ id, name }) => (
              <li key={id}>
                <button type="button" className={`role-tile ${id}`} aria-pressed={picked === id} onClick={() => setPicked(id)}>
                  <img src={avatarForRole(id).src} alt="" width="56" height="56" />
                  <strong>{name}</strong>
                  {tag(id) && <em>{current === id ? 'Yours' : 'Quiz pick'}</em>}
                </button>
              </li>
            ))}
          </ul>
          <div aria-live="polite">
            {role ? (
              <section key={role.id} className={`about-role role-stage ${role.id}`}>
                <div className="top">
                  <img src={avatarForRole(role.id).src} alt="" width="96" height="96" />
                  <div>
                    <h2>{role.name}</h2>
                    {tag(role.id) && <em>{tag(role.id)}</em>}
                  </div>
                  <p className="what">{role.text}</p>
                </div>
                <div className="jobs">
                  <h4>Jobs it can lead to</h4>
                  <ul>
                    {role.jobs.map((job) => <li key={job}>{job}</li>)}
                  </ul>
                  {skills.length > 0 && (
                    <>
                      <h4>Skills you’ll need</h4>
                      <ul>
                        {skills.map((skill) => <li key={skill}>{skill}</li>)}
                      </ul>
                    </>
                  )}
                </div>
              </section>
            ) : (
              <p className="role-empty">Tap a role to see its jobs and skills.</p>
            )}
          </div>
        </div>
      </div>
      <div className="lesson-foot">
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="button" className="btn dark lg block" disabled={!picked || busy || checking || blocked} onClick={submit}>
          {busy ? 'Saving…' : !picked ? 'Pick a role' : picked === current ? `Keep ${roleName(picked)}` : `Choose ${roleName(picked)}`}
        </button>
        {!lock && !checking && (
          <button type="button" className="btn block help-choose" onClick={() => go('/start/intro')}>
            <strong>Help me choose</strong>
            <small>Not sure? Try our industry-standard quiz to discover yourself.</small>
          </button>
        )}
      </div>
    </div>
  )
}
