import { Component, Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import { PASSOUT_YEARS, isValidMobile, useSession } from '../lib/session'
import { useProgram } from '../lib/program'
import { mascotFor } from '../lib/roleAvatars'
import { roleName } from '../lib/format'
import { Combobox } from '../components/Combobox'
import { Earned } from '../components/Recognition'
import InviteFriends from '../components/InviteFriends'
import CampusShell from '../components/CampusShell'

// The same 3D student badge as sign-up: grab it, throw it, click to flip it.
const Badge3D = lazy(() => import('./start/Badge3D'))

/** Shows `fallback` if the 3D badge fails (no WebGL, a lost context). */
class Fallback extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function canWebGL() {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function Me() {
  const { profile, user, colleges, departments, onSignOut } = useSession()
  const { data } = useProgram()
  const [mode, setMode] = useState('view') // view | edit | saved
  const [returned, setReturned] = useState(false) // give focus back to Edit after the form closes
  const role = profile.selectedRole
  const [gl] = useState(canWebGL)
  const [phone] = useState(() => window.matchMedia('(max-width: 960px)').matches)

  const details = [
    ['Mobile', profile.mobile],
    ['Email', profile.email || user.email],
    ['College', colleges.find((c) => c.id === profile.collegeId)?.name],
    ['Department', departments.find((d) => d.id === profile.departmentId)?.name],
    ['Passout year', profile.passoutYear],
  ]

  const name = profile.displayName || user.displayName || 'You'
  const face = {
    name: profile.displayName || user.displayName || '',
    college: colleges.find((c) => c.id === profile.collegeId)?.name || profile.collegeName || '',
    department: departments.find((d) => d.id === profile.departmentId)?.name || '',
    year: profile.passoutYear ? String(profile.passoutYear) : '',
    ready: true,
  }
  const badgeLabel = `Your student badge: ${[face.name, face.college, face.department, face.year && `batch of ${face.year}`].filter(Boolean).join(', ')}.`
  const flatBadge = (
    <div className="me-flat" role="img" aria-label={badgeLabel}>
      <img src={mascotFor(role?.id)} alt="" />
      <b>{name}</b>
      <span>{[face.college, face.year && `Batch of ${face.year}`].filter(Boolean).join(' · ')}</span>
    </div>
  )

  function close(next) {
    setReturned(true)
    setMode(next)
  }

  return (
    <CampusShell back={['/campus', 'Campus']}>

      <div className="cp-cols cp-profile me-layout">
        <div className="me-hang">
          {gl ? (
            <Fallback fallback={flatBadge}>
              <Suspense fallback={null}>
                <Badge3D face={face} label={badgeLabel} step={0} steps={1} strapLength={phone ? 0.45 : 0.6} size={phone ? 0.6 : 0.5} />
              </Suspense>
            </Fallback>
          ) : (
            flatBadge
          )}
        </div>

        <div className="cp-stack">
          <header className="cp-head cp-head-row">
            <h1>Your <span className="ln-hand-em ln-tagword ln-tagword--y">profile</span></h1>
            <button type="button" className="cp-signout" onClick={onSignOut}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5" /><path d="M5 12h11" />
              </svg>
              Sign out
            </button>
          </header>
          <section className={`cp-panel cp-role ${role ? `r-${role.id}` : ''}`} aria-label="You">
            <div className="cp-role-head">
              <span className="cp-av"><img src={mascotFor(role?.id)} alt="" /></span>
              <div>
                <h2>{name}</h2>
                <p>{role ? roleName(role.id) : 'No role yet'}</p>
              </div>
              <Link className="cp-cta light sm" to="/role" state={{ from: '/me' }}>{role ? 'Change role' : 'Pick a role'}</Link>
            </div>
          </section>
        <section className="cp-panel cp-details" aria-labelledby="details-h">
          <div className="details-head">
            <h2 id="details-h">Your details</h2>
            {mode !== 'edit' && (
              <button type="button" className="cp-cta sm" autoFocus={returned} onClick={() => setMode('edit')}>
                Edit details
              </button>
            )}
          </div>
          {mode === 'saved' && <p className="saved" role="status">Changes saved.</p>}
          {mode === 'edit' ? (
            <EditDetails onSaved={() => close('saved')} onCancel={() => close('view')} />
          ) : (
            <dl className="details">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || <span className="cp-muted">Not added</span>}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <Earned data={data} />
        <InviteFriends />
        </div>
      </div>

    </CampusShell>
  )
}

function EditDetails({ onSaved, onCancel }) {
  const { profile, user, colleges, departments, updateProfile } = useSession()
  // A college or department that has since been removed starts empty, so the student picks again.
  const listed = (options, id) => (options.some((o) => o.id === id) ? id : '')
  const [form, setForm] = useState(() => ({
    displayName: String(profile.displayName || user.displayName || '').slice(0, 30),
    mobile: profile.mobile || '',
    collegeId: listed(colleges, profile.collegeId),
    departmentId: listed(departments, profile.departmentId),
    passoutYear: PASSOUT_YEARS.includes(profile.passoutYear) ? String(profile.passoutYear) : '',
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  const missing =
    (!form.displayName.trim() && 'Add your name.') ||
    (!isValidMobile(form.mobile) && 'Enter a 10-digit mobile number.') ||
    (!form.collegeId && 'Pick your college from the list.') ||
    (!form.departmentId && 'Pick your department from the list.') ||
    (!form.passoutYear && 'Pick your passout year.') ||
    ''

  async function submit(e) {
    e.preventDefault()
    if (missing) return
    setBusy(true)
    setError('')
    try {
      await updateProfile({ ...form, displayName: form.displayName.trim(), passoutYear: Number(form.passoutYear) })
      onSaved()
    } catch (err) {
      setError(err.message || 'Couldn’t save your details. Try again.')
      setBusy(false)
    }
  }

  return (
    <form className="edit-details" onSubmit={submit}>
      <label className="field">
        <span className="field-label">First name or nickname</span>
        <input autoFocus required maxLength={30} autoComplete="given-name" value={form.displayName} onChange={(e) => set('displayName')(e.target.value)} />
      </label>
      <label className="field">
        <span className="field-label">Mobile number</span>
        <input type="tel" required inputMode="tel" autoComplete="tel" value={form.mobile} onChange={(e) => set('mobile')(e.target.value)} />
        <span className="field-hint">The number you use on campus WhatsApp.</span>
      </label>
      <Combobox label="College" placeholder="Type your college name" options={colleges} value={form.collegeId} onChange={set('collegeId')} allowNew />
      <Combobox label="Department" placeholder="Type your department, e.g. CSE" options={departments} value={form.departmentId} onChange={set('departmentId')} />
      <label className="field">
        <span className="field-label">Passout year</span>
        <span className="combo">
          <select required value={form.passoutYear} onChange={(e) => set('passoutYear')(e.target.value)}>
            <option value="">Select year</option>
            {PASSOUT_YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </span>
      </label>
      <p className="muted">You sign in with {profile.email || user.email}. It can’t be changed here.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {missing && <p className="muted" role="status">{missing}</p>}
      <div className="switch">
        <button type="submit" className="btn dark" disabled={busy || Boolean(missing)} aria-busy={Boolean(busy)}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
