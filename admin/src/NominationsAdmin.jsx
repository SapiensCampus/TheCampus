import { useState } from 'react'
import { listNominations, reviewNomination } from './api'
import { AREA_COLORS, Stat, Window, Pager, useAction, useData, usePage } from './ui'

const AWARDS = {
  builders: ['Best Builder', 'R'],
  hackers: ['Best Hacker', 'I'],
  creators: ['Best Creator', 'A'],
  connectors: ['Best Connector', 'S'],
  leaders: ['Best Leader', 'E'],
  planners: ['Best Planner', 'C'],
}
const STATUSES = {
  pending: ['To review', 'yellove'],
  approved: ['Approved', 'mint'],
  rejected: ['Rejected', 'peach'],
}
const when = (value) => (value ? new Date(value).toLocaleString() : '—')

/**
 * Self-nominations for Student of the Year, newest first.
 * The team approves or rejects each one; only approved ones will go to voting.
 * A student who edits an approved or rejected nomination sends it back to "To review".
 */
export default function NominationsAdmin() {
  const { busy, flash, run, setError } = useAction()
  const [data, , reload] = useData(listNominations, setError)
  const [award, setAward] = useState('')
  const [status, setStatus] = useState('pending')
  const all = data?.nominations || []
  const inAward = award ? all.filter((n) => n.roleId === award) : all
  const shown = status ? inAward.filter((n) => n.status === status) : inAward
  const { rows, pager, reset } = usePage(shown)
  const count = (s) => inAward.filter((n) => n.status === s).length

  async function review(n, next) {
    const name = n.displayName || n.email
    const done = { approved: `Approved ${name}`, rejected: `Rejected ${name}`, pending: `${name} is back to review` }[next]
    if (await run(() => reviewNomination(n.id, next), done)) reload()
  }

  return (
    <>
      {flash}
      <div className="stats">
        {Object.entries(AWARDS).map(([id, [label, area]]) => {
          const mine = all.filter((n) => n.roleId === id)
          const waiting = mine.filter((n) => n.status === 'pending').length
          return (
            <Stat key={id} label={label} value={mine.length} note={waiting ? `${waiting} to review` : 'nominations'} tone={AREA_COLORS[area]} />
          )
        })}
      </div>
      <Window
        title={`Nominations (${shown.length})`}
        actions={
          <>
            <div className="mode-tabs" role="group" aria-label="Filter by status">
              {[['pending', 'To review'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['', 'All']].map(([id, label]) => (
                <button key={id || 'all'} type="button" className={`btn sm${status === id ? ' dark' : ''}`} aria-pressed={status === id} onClick={() => { setStatus(id); reset() }}>
                  {label} ({id ? count(id) : inAward.length})
                </button>
              ))}
            </div>
            <select aria-label="Filter by award" value={award} onChange={(e) => { setAward(e.target.value); reset() }}>
              <option value="">All awards</option>
              {Object.entries(AWARDS).map(([id, [label]]) => <option key={id} value={id}>{label} of the Year</option>)}
            </select>
          </>
        }
      >
        {!data ? (
          <div className="empty"><strong>Loading nominations…</strong></div>
        ) : !shown.length ? (
          <div className="empty"><strong>{status === 'pending' ? 'Nothing to review' : 'No nominations here'}</strong></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Student</th><th>Award</th><th>College</th><th>Link</th><th>Notes</th><th>Sent</th><th>Status</th><th>Review</th></tr>
              </thead>
              <tbody>
                {rows.map((n) => (
                  <tr key={n.id}>
                    <td>{n.displayName || '—'}<br /><span className="muted">{n.email}</span></td>
                    <td><span className={`tag ${AREA_COLORS[AWARDS[n.roleId]?.[1]]}`}>{AWARDS[n.roleId]?.[0] || n.roleId}</span></td>
                    <td>{n.collegeName || '—'}</td>
                    <td><a href={n.link} target="_blank" rel="noreferrer noopener">{n.link.replace(/^https?:\/\//, '').slice(0, 40)}</a></td>
                    <td style={{ whiteSpace: 'pre-wrap', maxWidth: 320 }}>{n.notes}</td>
                    <td>{when(n.updatedAt)}</td>
                    <td>
                      <span className={`tag ${STATUSES[n.status][1]}`}>{STATUSES[n.status][0]}</span>
                      {n.reviewedBy && <><br /><span className="muted">{n.reviewedBy}</span></>}
                    </td>
                    <td>
                      <div className="row-actions">
                        {n.status !== 'approved' && (
                          <button type="button" className="btn sm dark" disabled={busy} onClick={() => review(n, 'approved')}>Approve</button>
                        )}
                        {n.status !== 'rejected' && (
                          <button type="button" className="btn sm danger" disabled={busy} onClick={() => review(n, 'rejected')}>Reject</button>
                        )}
                        {n.status !== 'pending' && (
                          <button type="button" className="btn sm ghost" disabled={busy} onClick={() => review(n, 'pending')}>Undo</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...pager} />
      </Window>
    </>
  )
}
