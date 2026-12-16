import { useEffect, useState } from 'react'
import { fetchMyInvite } from '../lib/api'

/** The student's own invite link for friends: share on WhatsApp or copy, and how many joined. */
export default function InviteFriends() {
  const [invite, setInvite] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetchMyInvite().then(setInvite, (err) => setError(err.message || 'Couldn’t load your invite link.'))
  }, [])

  if (error) return <p className="form-error" role="alert">{error}</p>
  if (!invite) return null
  const link = `${location.origin}/#/start/invite?code=${invite.code}`
  const left = Math.max(0, invite.maxLimit - invite.joined)
  const message = `Join me on SapiensCampus: find your role and join a free mentorship. Use my invite: ${link}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setError(`Couldn’t copy. Your link is ${link}`)
    }
  }

  return (
    <section className="cp-panel" aria-labelledby="invite-h">
      <h2 id="invite-h">Invite your friends</h2>
      <p>College is better explored together. {invite.joined} of {invite.maxLimit} friends joined with your code <strong>{invite.code}</strong>.</p>
      {!invite.active ? (
        <p className="muted">Your invite link is switched off. Ask the campus team if you need it back.</p>
      ) : !left ? (
        <p className="muted">All your invites are used. Ask the campus team if more friends want to join.</p>
      ) : (
        <div className="cp-actions">
          <a className="ln-btn dark sm" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
            Share on WhatsApp
          </a>
          <button type="button" className="ln-btn sm" onClick={copy}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
      )}
    </section>
  )
}
