import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useProgram } from '../lib/program'
import { useSession } from '../lib/session'
import { mascotFor } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { roleName } from '../lib/format'
import CampusShell from '../components/CampusShell'

/** Six roles to pick from, with one panel showing the picked one. Used after signup and to change role. */
export default function Role() {
  const { pack, profile, chooseRole, go } = useSession()
  const { data, error: loadError } = useProgram()
  const from = useLocation().state?.from || '/campus'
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
  const tag = (id) => (current === id ? 'Your role' : suggested.includes(id) ? 'Quiz pick' : '')

  async function submit() {
    if (picked === current) return go(from)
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
    <CampusShell>
      <Link className="cp-back" to={from}>← Back</Link>
      <header className="cp-head">
        <h1>{current ? 'Change your' : 'Pick your'} <span className="ln-hand-em ln-tagword ln-tagword--y">role</span></h1>
        <p className="ln-lead">
          {lock
            ? `You’re in ${lock.title || 'a program'} as a ${roleName(lock.roleId)} learner. You can switch once it ends.`
            : 'Tap a role to see the jobs and skills it leads to. You can switch until you join a program, then it stays fixed until the program ends.'}
        </p>
      </header>

      <div className="cp-role">
        <ul className="cp-picks">
          {ROLES.map(({ id, name, type }) => (
            <li key={id}>
              <button type="button" className={`cp-pick r-${id}`} aria-pressed={picked === id} onClick={() => setPicked(id)}>
                <span className="cp-av"><img src={mascotFor(id)} alt="" /></span>
                <span>
                  <strong>{name}</strong>
                  <small>{tag(id) || type}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <section className={`cp-card cp-detail ${role ? `r-${role.id}` : ''}`} aria-live="polite">
          {role ? (
            <>
              <div className="cp-card-top">
                <span className="cp-av big"><img src={mascotFor(role.id)} alt="" /></span>
                <div>
                  <h2>{role.name}</h2>
                  <p className="cp-type">{role.type}{tag(role.id) && ` · ${tag(role.id)}`}</p>
                </div>
              </div>
              <div className="cp-card-body">
                <p>{role.text}</p>
                <h3>Jobs it can lead to</h3>
                <ul className="cp-tags">{role.jobs.map((job) => <li key={job}>{job}</li>)}</ul>
                {skills.length > 0 && (
                  <>
                    <h3>Skills you’ll need</h3>
                    <ul className="cp-tags">{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="cp-card-body cp-empty">
              <p>Tap a role to see its jobs and skills.</p>
            </div>
          )}
        </section>
      </div>

      {error && <p className="cp-error" role="alert">{error}</p>}
      <div className="cp-actions cp-role-actions">
        <button type="button" className="ln-btn dark" disabled={!picked || busy || checking || blocked} onClick={submit}>
          {busy ? 'Saving…' : !picked ? 'Pick a role' : picked === current ? `Keep ${roleName(picked)}` : `Choose ${roleName(picked)}`}
        </button>
        {!lock && !checking && (
          <button type="button" className="ln-btn" onClick={() => go('/start/intro')}>Help me choose: take the quiz</button>
        )}
      </div>
    </CampusShell>
  )
}
