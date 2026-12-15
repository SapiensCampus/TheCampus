import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { fetchNominations, saveNomination } from '../lib/api'
import { ROLES, awardTitle } from '../lib/roles'
import { avatarForRole } from '../lib/roleAvatars'
import { Header } from '../components/Chrome'
import './campus.css'

const Soon = () => <span className="soon">Voting · coming soon</span>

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

/** Six awards, one per role. */
export function Awards() {
  const [mine] = useMine()
  return (
    <div className="campus">
      <Header login={false} />
      <main className="campus-main">
        <Link className="back" to="/campus">← Campus</Link>
        <h1>Student of the Year</h1>
        <p className="lead">Six roles, six awards. Nominate yourself with a link to your work and a few words on why.</p>
        <ul className="award-grid">
          {ROLES.map((role) => (
            <li key={role.id}>
              <Link to={`/campus/awards/${role.id}`} className={`award ${role.id}`}>
                <img src={avatarForRole(role.id).src} alt="" width="64" height="64" />
                <h2>{awardTitle(role)}</h2>
                <p>{role.text}</p>
                {mine?.[role.id] && <em className="done">Nominated ✓</em>}
                <Soon />
                <span className="cta">{mine?.[role.id] ? 'Edit nomination' : 'Nominate yourself'} →</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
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
    <div className="campus">
      <Header login={false} />
      <main className="campus-main narrow">
        <Link className="back" to="/campus/awards">← All awards</Link>
        <div className={`award-head ${role.id}`}>
          <img src={avatarForRole(role.id).src} alt="" width="80" height="80" />
          <div>
            <h1>{awardTitle(role)}</h1>
            <p>{role.text}</p>
          </div>
        </div>

        <section className="voting" aria-label="Voting">
          <strong>Voting</strong>
          <Soon />
          <p>You’ll be able to vote for your favourite nominees here once voting opens.</p>
        </section>

        {sent ? (
          <section className="sent" role="status">
            <h2>You’re nominated ✓</h2>
            <p>The campus team will review your nomination. You can edit it any time before voting opens.</p>
            <button type="button" className="btn dark" onClick={() => setSent(false)}>Edit nomination</button>
          </section>
        ) : (
          <form className="nominate" onSubmit={submit}>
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
              <small>LinkedIn, GitHub, Behance, Instagram, a project demo, a certificate.</small>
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
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn dark lg block" disabled={busy || !mine}>
              {busy ? 'Saving…' : saved ? 'Update nomination' : 'Nominate me'}
            </button>
          </form>
        )}
      </main>
    </div>
  )
}
