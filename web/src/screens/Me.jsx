import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PASSOUT_YEARS, isValidMobile, useSession } from '../lib/session'
import { useProgram } from '../lib/program'
import { avatarForRole } from '../lib/roleAvatars'
import { roleName } from '../lib/format'
import { Combobox } from '../components/Combobox'
import { Earned } from '../components/Recognition'
import InviteFriends from '../components/InviteFriends'

export default function Me() {
  const { profile, user, colleges, departments, onSignOut } = useSession()
  const { data } = useProgram()
  const [mode, setMode] = useState('view') // view | edit | saved
  const [returned, setReturned] = useState(false) // give focus back to Edit after the form closes
  const role = profile.selectedRole
  const avatar = avatarForRole(role)

  const details = [
    ['Mobile', profile.mobile],
    ['Email', profile.email || user.email],
    ['College', colleges.find((c) => c.id === profile.collegeId)?.name],
    ['Department', departments.find((d) => d.id === profile.departmentId)?.name],
    ['Passout year', profile.passoutYear],
  ]

  function close(next) {
    setReturned(true)
    setMode(next)
  }

  return (
    <div className="pad profile">
      <div className="id-card">
        {avatar && <img className="mascot" src={avatar.src} alt={avatar.alt} width="96" height="96" />}
        <div>
          <h1 className="wrap-name">{profile.displayName || user.displayName || 'You'}</h1>
          {role && <p>{roleName(role.id)}</p>}
          <Link to="/role">{role ? 'Change role' : 'Pick a role'}</Link>
        </div>
      </div>

      <Earned data={data} />
      <InviteFriends />

      <section aria-labelledby="details-h">
        <div className="details-head">
          <h2 id="details-h">Your details</h2>
          {mode !== 'edit' && (
            <button type="button" className="btn sm" autoFocus={returned} onClick={() => setMode('edit')}>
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
                <dd>{value || <span className="muted">Not added</span>}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <button type="button" className="linkish sign-out" onClick={onSignOut}>Sign out</button>
    </div>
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
        <button type="submit" className="btn dark" disabled={busy || Boolean(missing)}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
