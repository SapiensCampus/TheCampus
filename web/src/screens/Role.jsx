import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useProgram } from '../lib/program'
import { pickedRole, clearNext, useSession } from '../lib/session'
import { roleName } from '../lib/format'
import RoleCards from '../components/RoleCards'
import CampusShell from '../components/CampusShell'

/** The six role cards inside the campus. Used to pick a first role and to change it. */
export default function Role() {
  const { profile, chooseRole, go } = useSession()
  const { data, error: loadError } = useProgram()
  const from = useLocation().state?.from || '/campus'
  const current = profile.selectedRole?.id || ''
  // a role chosen on /discover before signing in, waiting to be confirmed
  const [picked] = useState(pickedRole)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  useEffect(clearNext, [])
  // While a program holds the student, only its role can be chosen.
  const lock = data?.lock
  const checking = Boolean(current) && !data && !loadError
  const suggested = (profile.roles || []).map((r) => r.id)
  const tag = (id) =>
    current === id ? 'Your role' : picked === id ? 'Your pick' : suggested.includes(id) ? 'Quiz pick' : ''

  async function choose(id) {
    if (id === current) return go(from)
    setBusy(id)
    setError('')
    try {
      await chooseRole(id, from)
    } catch (err) {
      setError(err.message)
      setBusy('')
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
            : 'You can switch until you join a program, then it stays fixed until the program ends.'}
        </p>
        {!lock && !checking && (
          <button type="button" className="ln-btn yellow" onClick={() => go('/start/intro')}>Not sure? Take the quiz</button>
        )}
      </header>

      {error && <p className="cp-error" role="alert">{error}</p>}
      <RoleCards
        current={current}
        picked={picked}
        tag={tag}
        action={({ id, name }) => (
          <button
            type="button"
            className={`ln-btn sm${id === current ? '' : ' dark'}`}
            disabled={Boolean(busy) || checking || Boolean(lock && id !== lock.roleId)}
            onClick={() => choose(id)}
          >
            {busy === id ? 'Saving…' : id === current ? `Keep ${name}` : `Choose ${name}`}
          </button>
        )}
      />
    </CampusShell>
  )
}
