import { useState } from 'react'
import { listNominations } from './api'
import { AREA_COLORS, Stat, Window, Pager, useAction, useData, usePage } from './ui'

const AWARDS = {
  builders: ['Best Builder', 'R'],
  hackers: ['Best Hacker', 'I'],
  creators: ['Best Creator', 'A'],
  connectors: ['Best Connector', 'S'],
  leaders: ['Best Leader', 'E'],
  planners: ['Best Planner', 'C'],
}
const when = (value) => (value ? new Date(value).toLocaleString() : '—')

/** Self-nominations for Student of the Year, newest first. */
export default function NominationsAdmin() {
  const { flash, setError } = useAction()
  const [data] = useData(listNominations, setError)
  const [award, setAward] = useState('')
  const all = data?.nominations || []
  const shown = award ? all.filter((n) => n.roleId === award) : all
  const { rows, pager } = usePage(shown)

  return (
    <>
      {flash}
      <div className="stats">
        {Object.entries(AWARDS).map(([id, [label, area]]) => (
          <Stat key={id} label={label} value={all.filter((n) => n.roleId === id).length} note="nominations" tone={AREA_COLORS[area]} />
        ))}
      </div>
      <Window
        title={`Nominations (${shown.length})`}
        actions={
          <select aria-label="Filter by award" value={award} onChange={(e) => setAward(e.target.value)}>
            <option value="">All awards</option>
            {Object.entries(AWARDS).map(([id, [label]]) => <option key={id} value={id}>{label} of the Year</option>)}
          </select>
        }
      >
        {!data ? (
          <div className="empty"><strong>Loading nominations…</strong></div>
        ) : !shown.length ? (
          <div className="empty"><strong>No nominations yet</strong></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Student</th><th>Award</th><th>College</th><th>Link</th><th>Notes</th><th>Sent</th></tr>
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
