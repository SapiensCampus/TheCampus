import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { fetchNominations, saveNomination } from '../lib/api'
import { ROLES, awardTitle } from '../lib/roles'
import { mascotFor } from '../lib/roleAvatars'
import { useSession } from '../lib/session'
import CampusShell from '../components/CampusShell'

const Soon = () => <span className="cp-soon">Voting opens soon</span>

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

/** Six awards, one per role. The student's own role comes first. */
export function Awards() {
  const [mine] = useMine()
  const ownRole = useSession().profile?.selectedRole?.id
  const roles = [...ROLES].sort((a, b) => (b.id === ownRole) - (a.id === ownRole))
  return (
    <CampusShell back={['/campus', 'Campus']}>
      <header className="cp-head">
        <h1>Student of the <span className="ln-hand-em ln-tagword ln-tagword--y">Year</span></h1>
        <p className="ln-lead">Six roles, six awards. Nominate yourself with a link to your work and a few words on why.</p>
      </header>
      <ul className="cp-grid">
        {roles.map((role) => (
          <li key={role.id} className={`cp-card r-${role.id}`}>
            <div className="cp-card-top">
              <span className="cp-av"><img src={mascotFor(role.id)} alt="" /></span>
              <h2>{awardTitle(role)}</h2>
            </div>
            <div className="cp-card-body">
              <p>{role.text}</p>
              <p className="cp-chips">
                {role.id === ownRole && <span className="cp-chip">Your role</span>}
                {mine?.[role.id] && <span className="cp-chip dark">Nominated ✓</span>}
                <Soon />
              </p>
              <Link to={`/campus/awards/${role.id}`} className="ln-btn dark sm">
                {mine?.[role.id] ? 'Edit nomination' : 'Nominate yourself'}
              </Link>
            </div>
          </li>
        ))}
      </ul>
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

  return (
    <CampusShell back={['/campus/awards', 'all awards']}>
      <div className="cp-cols">
        <aside className={`cp-card r-${role.id}`}>
          <div className="cp-card-top">
            <span className="cp-av"><img src={mascotFor(role.id)} alt="" /></span>
            <h1>{awardTitle(role)}</h1>
          </div>
          <div className="cp-card-body">
            <p>{role.text}</p>
            <div className="cp-voting">
              <strong>Voting</strong>
              <Soon />
              <p>You’ll vote for your favourite nominees here once voting opens.</p>
            </div>
          </div>
        </aside>

        {sent ? (
          <section className="cp-panel cp-sent" role="status">
            <h2>You’re nominated ✓</h2>
            <p>The campus team will review your nomination. You can edit it until voting opens.</p>
            <button type="button" className="ln-btn dark sm" onClick={() => setSent(false)}>Edit nomination</button>
          </section>
        ) : (
          <form className="cp-panel cp-form" onSubmit={submit}>
            <h2>{saved ? 'Your nomination' : 'Nominate yourself'}</h2>
            <label>
              <span>Link to your profile or proof</span>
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
            <label>
              <span>Why you?</span>
              <textarea
                required
                rows={5}
                minLength={10}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tell us what you made or did, in a few lines."
              />
              <small>{notes.length}/500</small>
            </label>
            {error && <p className="cp-error" role="alert">{error}</p>}
            <button type="submit" className="ln-btn dark" disabled={busy || !mine}>
              {busy ? 'Saving…' : saved ? 'Update nomination' : 'Nominate me'}
            </button>
          </form>
        )}
      </div>
    </CampusShell>
  )
}
