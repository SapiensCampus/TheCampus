import { useState } from 'react'
import { useProgram } from '../lib/program'
import { useSession } from '../lib/session'
import { avatarForRole } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { roleName } from '../lib/format'
import { LufySays } from '../components/Chrome'

/** All six roles. Opening a card picks it. Used right after signup and for changing role later. */
export default function Role() {
  const { pack, profile, chooseRole, go } = useSession()
  const { data, error: loadError } = useProgram()
  const current = profile.selectedRole?.id || ''
  const [picked, setPicked] = useState(current)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // While a program holds the student, only its role can be chosen.
  const lock = data?.lock
  const blocked = Boolean(lock && picked !== lock.roleId)
  const checking = Boolean(current) && !data && !loadError
  const suggested = (profile.roles || []).map((r) => r.id)
  const skillsFor = (id) => Object.values(pack?.roleMap || {}).find((r) => r.id === id)?.skills || []

  async function submit() {
    if (picked === current) return go('/home')
    setBusy(true)
    setError('')
    try {
      await chooseRole(picked)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="onboard">
      <div className="onboard-top">
        <button type="button" className="lesson-x" onClick={() => go(current ? '/home' : '/start/profile')} aria-label="Back">
          ←
        </button>
      </div>
      <div className="onboard-body">
        <LufySays>{current ? 'Switch your role here.' : 'Pick a role to start.'} Tap a card to see its jobs and skills.</LufySays>
        {lock ? (
          <div className="notice" role="status">
            <p>
              You’re in {lock.title || 'a program'} as a {roleName(lock.roleId)} learner. You can switch roles once it ends.
            </p>
          </div>
        ) : (
          <p><strong>Don’t worry, you can change your role anytime.</strong></p>
        )}
        <ul className="about-roles role-cards">
          {ROLES.map((role) => {
            const open = picked === role.id
            const skills = skillsFor(role.id)
            return (
              <li key={role.id} className={`about-role ${role.id}${open ? ' selected' : ''}`}>
                <button type="button" className="top" aria-expanded={open} onClick={() => setPicked(role.id)}>
                  <img src={avatarForRole(role.id).src} alt="" width="64" height="64" />
                  <span>
                    <strong>{role.name}</strong>
                    {current === role.id ? <em>Your role</em> : suggested.includes(role.id) && <em>Suggested by your quiz</em>}
                  </span>
                  <span className="what">{role.text}</span>
                </button>
                {open && (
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
                )}
              </li>
            )
          })}
        </ul>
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
