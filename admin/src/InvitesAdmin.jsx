import { useState } from 'react'
import { createInvite, deactivateInvite, listInvites, updateInvite } from './api'
import { Stat, Window, useAction, useData } from './ui'

const BLANK = { code: '', label: '', maxLimit: 50 }

export default function InvitesAdmin({ isSuper }) {
  const { busy, flash, run, setError } = useAction()
  const [data, , reload] = useData(listInvites, setError)
  const [form, setForm] = useState(BLANK)
  // Students' own codes live in the User invites tab.
  const invites = (data?.invites || []).filter((i) => !i.ownerUid)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const change = (action, done) =>
    run(async () => {
      await action()
      await reload()
    }, done)

  function create(e) {
    e.preventDefault()
    change(async () => {
      await createInvite({ ...form, maxLimit: Number(form.maxLimit) })
      setForm(BLANK)
    }, 'Invite code created')
  }

  function toggle(invite) {
    const off = invite.active === false
    change(
      () => (off ? updateInvite(invite.code, { ...invite, active: true }) : deactivateInvite(invite.code)),
      `${off ? 'Reactivated' : 'Deactivated'} ${invite.code}`
    )
  }

  return (
    <>
      {flash}
      <div className="stats">
        <Stat label="Codes" value={invites.length} note="configured" />
        <Stat label="Active" value={invites.filter((i) => i.active !== false).length} note="usable" tone="mint" />
        <Stat label="Consumed" value={invites.reduce((sum, i) => sum + (i.consumption || 0), 0)} note="signups bound" tone="sky" />
      </div>

      {isSuper && (
        <Window title="Create invite code">
          <form className="stack" onSubmit={create}>
            <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
              <label>
                <span>Code</span>
                <input required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="CAMPUS26" />
              </label>
              <label>
                <span>Label</span>
                <input value={form.label} onChange={set('label')} placeholder="Batch / college" />
              </label>
              <label>
                <span>Max limit</span>
                <input type="number" min={1} required value={form.maxLimit} onChange={set('maxLimit')} />
              </label>
            </div>
            <button type="submit" className="btn dark sm" disabled={busy}>
              {busy ? 'Saving…' : 'Create invite'}
            </button>
          </form>
        </Window>
      )}

      <Window
        title={`Invite codes · ${invites.length}`}
        actions={<button type="button" className="btn sm ghost" onClick={reload}>Refresh</button>}
      >
        {!invites.length ? (
          <p className="muted">No invite codes yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Label</th>
                  <th>Used</th>
                  <th>Limit</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {invites.map((invite) => (
                  <tr key={invite.code}>
                    <td><strong>{invite.code}</strong></td>
                    <td>{invite.label || '—'}</td>
                    <td>{invite.consumption || 0}</td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        defaultValue={invite.maxLimit}
                        style={{ width: 88 }}
                        aria-label={`Limit for ${invite.code}`}
                        onBlur={(e) => {
                          const maxLimit = Number(e.target.value)
                          if (maxLimit && maxLimit !== invite.maxLimit) {
                            change(() => updateInvite(invite.code, { ...invite, maxLimit }), `Updated limit for ${invite.code}`)
                          }
                        }}
                      />
                    </td>
                    <td>{invite.active === false ? 'Inactive' : 'Active'}</td>
                    <td>
                      {isSuper && (
                        <button type="button" className="btn sm ghost" disabled={busy} onClick={() => toggle(invite)}>
                          {invite.active === false ? 'Reactivate' : 'Deactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Window>
    </>
  )
}
