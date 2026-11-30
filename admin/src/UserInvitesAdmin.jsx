import { listInvites, updateInvite } from './api'
import { Stat, Window, useAction, useData } from './ui'

/** Students' own invite codes for friends: who owns each, how many joined, and the limit and on/off switch. */
export default function UserInvitesAdmin() {
  const { busy, flash, run, setError } = useAction()
  const [data, , reload] = useData(listInvites, setError)
  const invites = (data?.invites || [])
    .filter((i) => i.ownerUid)
    .sort((a, b) => b.consumption - a.consumption || String(b.createdAt).localeCompare(String(a.createdAt)))

  const change = (invite, patch, done) =>
    run(async () => {
      await updateInvite(invite.code, { ...invite, ...patch })
      await reload()
    }, done)

  return (
    <>
      {flash}
      <div className="stats">
        <Stat label="Students sharing" value={invites.length} note="have a link" />
        <Stat label="Friends joined" value={invites.reduce((sum, i) => sum + i.consumption, 0)} note="through them" tone="mint" />
        <Stat label="Used up" value={invites.filter((i) => i.consumption >= i.maxLimit).length} note="at their limit" tone="sky" />
      </div>

      <Window
        title={`User invites · ${invites.length}`}
        actions={<button type="button" className="btn sm ghost" onClick={reload}>Refresh</button>}
      >
        {!invites.length ? (
          <p className="muted">No student has opened their invite link yet. A code is made the first time a student opens home.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Code</th>
                  <th>Joined</th>
                  <th>Limit</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {invites.map((invite) => (
                  <tr key={invite.code}>
                    <td>
                      <strong>{invite.ownerName || '—'}</strong>
                      <br />
                      <small className="muted">{invite.ownerEmail}</small>
                    </td>
                    <td><strong>{invite.code}</strong></td>
                    <td>{invite.consumption}</td>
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
                            change(invite, { maxLimit }, `Updated limit for ${invite.code}`)
                          }
                        }}
                      />
                    </td>
                    <td>{invite.active === false ? 'Off' : invite.consumption >= invite.maxLimit ? 'Used up' : 'On'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn sm ghost"
                        disabled={busy}
                        onClick={() => change(invite, { active: invite.active === false }, `${invite.code} switched ${invite.active === false ? 'on' : 'off'}`)}
                      >
                        {invite.active === false ? 'Switch on' : 'Switch off'}
                      </button>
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
