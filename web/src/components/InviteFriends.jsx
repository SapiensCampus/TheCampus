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
      <p>College is better explored together. {invite.joined} of {invite.maxLimit} friends have joined with your code.</p>
      {!invite.active ? (
        <p className="muted">Your invite link is switched off. Ask the campus team if you need it back.</p>
      ) : !left ? (
        <p className="muted">All your invites are used. Ask the campus team if more friends want to join.</p>
      ) : (
        <div className="iv">
          <div className="iv-ticket">
            <span>
              <small>Your invite code</small>
              <b>{invite.code}</b>
            </span>
            <button type="button" className="iv-copy" onClick={copy} aria-live="polite">
              {copied ? 'Copied ✓' : 'Copy link'}
            </button>
          </div>
          <a className="iv-share" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
            <span className="iv-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
              </svg>
            </span>
            <span className="iv-text">
              <b>Share on WhatsApp</b>
              <small>{left === 1 ? '1 invite left' : `${left} invites left`}</small>
            </span>
            <span className="iv-go" aria-hidden="true">→</span>
          </a>
        </div>
      )}
    </section>
  )
}
