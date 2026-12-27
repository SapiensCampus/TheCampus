import { useState } from 'react'
import { Link } from 'react-router-dom'
import { claimCertificate } from '../lib/api'
import { useProgram } from '../lib/program'
import { roleName } from '../lib/format'

/** Campus admission and every certificate the student has earned. Shown on My Program and Profile. */
export function Earned({ data }) {
  const { certificates = [], campus } = data || {}
  return (
    <>
      {campus && (
        <div className="pg-status approved" role="status">
          <h2>You’re in the campus</h2>
          {campus.link ? (
            <a className="btn dark lg block" href={campus.link} target="_blank" rel="noreferrer">Join the campus WhatsApp group</a>
          ) : (
            <p>We’ll send your group invite soon.</p>
          )}
        </div>
      )}
      {certificates.map((c) => (
        <Link key={c.id} className="btn block" to={`/verify/${c.id}`}>
          View your {roleName(c.roleId)} certificate
        </Link>
      ))}
    </>
  )
}

/** After the final goal: confirm the printed name and where to send goodies. */
export function Finished({ tribeId, completion }) {
  const { show } = useProgram()
  const { certificate, goodiesSent } = completion
  const [name, setName] = useState(completion.name)
  const [address, setAddress] = useState(completion.address)
  const [editing, setEditing] = useState(!certificate || !completion.address)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const missing = !certificate && name.trim().length < 2 ? 'Add your name.' : address.trim().length < 10 ? 'Add your full delivery address.' : ''

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      show(await claimCertificate(tribeId, { name, address }))
      setEditing(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="week" aria-labelledby="done-h">
      <h2 id="done-h">You finished all four weeks</h2>
      {certificate?.revoked && <p className="form-error" role="alert">Your certificate was withdrawn. Ask your tribe admin.</p>}
      {goodiesSent ? (
        <p>Your goodies are on the way.</p>
      ) : editing ? (
        <form className="apply" onSubmit={submit}>
          {!certificate && (
            <label className="field">
              <span className="field-label">Your name, as it should appear on the certificate</span>
              <input maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              <span className="field-hint">Check the spelling. You can’t change it later.</span>
            </label>
          )}
          <label className="field">
            <span className="field-label">Delivery address for your goodies</span>
            <textarea rows={4} maxLength={500} autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {missing && <p className="muted">{missing}</p>}
          <button type="submit" className="btn dark lg block" disabled={busy || Boolean(missing)} aria-busy={Boolean(busy)}>
            {busy ? 'Saving…' : certificate ? 'Save address' : 'Get my certificate'}
          </button>
        </form>
      ) : (
        <>
          <p>Goodies will go to: {completion.address}</p>
          <button type="button" className="linkish" onClick={() => setEditing(true)}>Change address</button>
        </>
      )}
    </section>
  )
}
