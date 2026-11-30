import { useEffect, useState } from 'react'
import { getUser, listUsers, setUserAccess } from './api'
import { AREAS, AREA_COLORS, Flash, Pager, Stat, Window } from './ui'

const PAGE_SIZE = 25
const formatWhen = (value) => (value ? new Date(value).toLocaleString() : '—')
const roleOf = (user) => user.selectedRole?.name || user.roles?.[0]?.name || (user.hasAnswers ? 'Unpicked' : '—')

function ScoreChips({ scores }) {
  const areas = AREAS.filter((key) => scores?.[key] != null)
  if (!areas.length) return <span className="muted">—</span>
  return (
    <div className="score-chips">
      {areas.map((key) => (
        <span key={key} className={`tag ${AREA_COLORS[key]}`}>
          {key}:{scores[key]}
        </span>
      ))}
    </div>
  )
}

export function UserDetail({ uid, onClose }) {
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')

  // The parent keys this by uid, so each student starts empty.
  useEffect(() => {
    getUser(uid)
      .then((res) => setUser(res.user))
      .catch((err) => setError(err.message))
  }, [uid])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-dialog user-detail-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <Window
          title="Student"
          titleId="user-detail-title"
          className="user-detail-body"
          actions={<button type="button" className="btn sm ghost" onClick={onClose}>Close</button>}
        >
            {!user && !error && (
              <div className="empty">
                <strong>Loading student…</strong>
              </div>
            )}
            <Flash err={error} />
            {user && (
              <>
                <header className="user-detail-hero">
                  <div>
                    <p className="mono">Profile</p>
                    <h2>{user.displayName || 'Unnamed student'}</h2>
                    <p className="user-detail-email">{user.email || '—'}</p>
                  </div>
                  <span className={`tag ${user.hasAnswers ? 'mint' : 'peach'}`}>
                    {user.hasAnswers ? 'Discovery done' : 'No discovery yet'}
                  </span>
                </header>

                <div className="user-detail-grid">
                  <div className="user-detail-card">
                    <span className="label">College</span>
                    <strong>{user.collegeName || user.collegeId || '—'}</strong>
                  </div>
                  <div className="user-detail-card">
                    <span className="label">Department</span>
                    <strong>{user.departmentName || user.departmentId || '—'}</strong>
                  </div>
                  <div className="user-detail-card">
                    <span className="label">Passout</span>
                    <strong>{user.passoutYear || '—'}</strong>
                  </div>
                  <div className="user-detail-card">
                    <span className="label">Mobile</span>
                    <strong>{user.mobile || '—'}</strong>
                  </div>
                  <div className="user-detail-card">
                    <span className="label">Invite</span>
                    <strong className="mono">{user.inviteCode || '—'}</strong>
                  </div>
                  <div className="user-detail-card">
                    <span className="label">Invited by</span>
                    <strong>{user.invitedBy || '—'}</strong>
                  </div>
                  <div className="user-detail-card">
                    <span className="label">Joined</span>
                    <strong>{formatWhen(user.createdAt)}</strong>
                  </div>
                </div>

                <section className="user-detail-section">
                  <div className="user-detail-section-head">
                    <h3>Discovery</h3>
                    <span className="muted">
                      {user.answerCount ? `${user.answerCount} answers` : 'No answers stored'}
                    </span>
                  </div>
                  <div className="user-detail-role-row">
                    <div>
                      <span className="label">Selected role</span>
                      <strong>
                        {roleOf(user)}
                      </strong>
                      {user.selectedRole?.score != null && (
                        <span className="muted"> · score {user.selectedRole.score}</span>
                      )}
                    </div>
                    <ScoreChips scores={user.scores} />
                  </div>
                  {user.roles.length > 0 && (
                    <div className="role-chip-row">
                      {user.roles.map((role) => (
                        <span
                          key={role.id || role.name}
                          className={`tag ${
                            user.selectedRole?.id === role.id ? 'mint' : ''
                          }`}
                        >
                          {role.name || role.id}
                          {role.score != null ? ` · ${role.score}` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                <p className="user-detail-meta mono">
                  uid {user.id}
                  {user.updatedAt ? ` · updated ${formatWhen(user.updatedAt)}` : ''}
                </p>
              </>
            )}
        </Window>
      </div>
    </div>
  )
}

export default function UsersAdmin({ canManage }) {
  const [users, setUsers] = useState([])
  const [total, setTotal] = useState(0)
  // One cursor per page visited; the last one is the page on screen.
  const [cursors, setCursors] = useState([''])
  const [nextCursor, setNextCursor] = useState(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [selectedUid, setSelectedUid] = useState(null)
  const cursor = cursors.at(-1)

  useEffect(() => {
    let alive = true
    setBusy(true)
    setError('')
    listUsers({ limit: PAGE_SIZE, cursor })
      .then((data) => {
        if (!alive) return
        setUsers(data.users)
        setTotal(data.total)
        setNextCursor(data.nextCursor)
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setBusy(false))
    return () => {
      alive = false
    }
  }, [cursor])

  async function changeAccess(row, access) {
    const who = row.email || row.displayName
    const question =
      access === 'admin' ? `Give ${who} admin access to this console?` : `Remove admin access for ${who}?`
    if (!window.confirm(question)) return
    setBusy(true)
    setError('')
    try {
      await setUserAccess(row.id, access)
      // Access belongs to the email, so every row sharing it changes.
      setUsers((list) => list.map((u) => (u.email === row.email ? { ...u, access } : u)))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Flash err={error} />

      <div className="stats">
        <Stat label="Total" value={total} note="signed-up users" />
        <Stat label="This page" value={users.filter((row) => row.hasAnswers).length} note="with discovery" tone="mint" />
        <Stat label="Page size" value={PAGE_SIZE} note="rows per request" tone="sky" />
      </div>

      <Window title={`Users · ${total}`}>
          {users.length === 0 && !busy ? (
            <div className="empty">
              <strong>No signed-up users yet</strong>
              <p className="muted">Profiles appear after invite + college signup.</p>
            </div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="users-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>College</th>
                      <th>Role</th>
                      <th>Scores</th>
                      <th>Invited by</th>
                      <th>Joined</th>
                      {canManage && <th>Access</th>}
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((row) => (
                      <tr
                        key={row.id}
                        className="users-row"
                        onClick={() => setSelectedUid(row.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            setSelectedUid(row.id)
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        aria-label={`View ${row.displayName || row.email || 'student'}`}
                      >
                        <td>
                          <strong>{row.displayName || 'Unnamed'}</strong>
                          <div className="email muted">{row.email || '—'}</div>
                        </td>
                        <td>
                          {row.collegeName || row.collegeId || '—'}
                          {row.departmentName || row.departmentId ? (
                            <div className="muted">
                              {row.departmentName || row.departmentId}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          {roleOf(row)}
                        </td>
                        <td>
                          <ScoreChips scores={row.scores} />
                        </td>
                        <td>{row.invitedBy || '—'}</td>
                        <td>{formatWhen(row.createdAt)}</td>
                        {canManage && (
                          // Keep clicks and keys here from opening the student.
                          <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                            {row.access === 'superadmin' || !row.email ? (
                              row.access === 'superadmin' ? 'Superadmin' : 'Member'
                            ) : (
                              <select
                                value={row.access || 'member'}
                                disabled={busy}
                                aria-label={`Access for ${row.email}`}
                                onChange={(e) => changeAccess(row, e.target.value)}
                              >
                                <option value="member">Member</option>
                                <option value="admin">Admin</option>
                              </select>
                            )}
                          </td>
                        )}
                        <td className="users-row-action">
                          <span className="btn sm ghost">View</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager
                page={cursors.length}
                pageSize={PAGE_SIZE}
                total={total}
                hasPrev={cursors.length > 1}
                hasNext={Boolean(nextCursor)}
                onPrev={() => setCursors(cursors.slice(0, -1))}
                onNext={() => setCursors([...cursors, nextCursor])}
                busy={busy}
              />
            </>
          )}
      </Window>

      {selectedUid && (
        <UserDetail key={selectedUid} uid={selectedUid} onClose={() => setSelectedUid(null)} />
      )}
    </>
  )
}
