import { useState } from 'react'
import {
  addToShortlist,
  autoAssignMentors,
  confirmShortlist,
  decideApplication,
  downloadGoalFile,
  reviewGoal,
  setStudentMentor,
} from './api'
import { roleAvatar, roleName, showDate } from './dates'
import { useStudents } from './useStudents'
import { Pager, usePage } from './ui'

const STATUS = { applied: 'Applied', approved: 'Approved', declined: 'Declined' }
const GOAL = { pending: 'waiting for review', approved: 'approved', changes: 'needs changes' }
const nameOf = (row) => row.name || row.email
const foundation = (row) => [1, 2].map((n) => `Week ${n} ${GOAL[row.goals[n]?.status] || 'not sent'}`).join(', ')

export function Problem({ students }) {
  const { data, error, load } = students
  return (
    <>
      {error && (
        <div className="flash err" role="alert">
          <div>{error}</div>
          <button type="button" className="btn sm" onClick={load}>Reload</button>
        </div>
      )}
      {!data && !error && <p className="muted" aria-busy="true">Loading students…</p>}
    </>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  )
}

export function Applications({ tribe, onTribe }) {
  const students = useStudents(tribe.id)
  const { data, busy, run, setData } = students
  const rows = data?.applications || []
  const page = usePage(rows)
  const count = (status) => rows.filter((r) => r.status === status).length

  async function decide(row, decision) {
    if (row.status === 'approved' && !window.confirm(`Remove ${nameOf(row)} from this tribe?`)) return
    const res = await run(() => decideApplication(tribe.id, row.uid, decision))
    if (!res) return
    setData((d) => ({
      ...d,
      applications: d.applications.map((r) => (r.uid === row.uid ? { ...r, status: res.status } : r)),
    }))
    onTribe({ approvedCount: res.approvedCount })
  }

  return (
    <div className="stack">
      <p role="status">
        <strong>{tribe.approvedCount} of {tribe.seats} seats filled.</strong>
        {data ? ` ${count('applied')} waiting, ${count('declined')} declined.` : ''}
      </p>
      <Problem students={students} />
      {data && !rows.length && <Empty title="No applications yet">They appear here when students of this role apply to the program.</Empty>}
      {rows.length > 0 && (
        <ul className="app-list">
          {page.rows.map((r) => (
            <ApplicationRow key={r.uid} row={r} college={r.collegeId} closed={Boolean(data.tribe.shortlistedAt)} busy={busy} onDecide={decide} />
          ))}
        </ul>
      )}
      {rows.length > 0 && <Pager {...page.pager} busy={busy} />}
    </div>
  )
}

/** One application with its approve and decline buttons. `closed` means no new approvals. */
export function ApplicationRow({ row: r, role, college, closed, busy, onDecide, onView, questions = [] }) {
  return (
    <li className="app-row">
      {role && <img src={roleAvatar(role)} alt="" width="40" height="40" />}
      <div className="who">
        <h4>
          {nameOf(r)}
          {r.status !== 'applied' && <span className={`tag${r.status === 'approved' ? ' mint' : ' peach'}`}>{STATUS[r.status]}</span>}
        </h4>
        <p className="muted">
          {[role && roleName(role), r.pathTitle, college].filter(Boolean).join(', ')}
        </p>
        <p className="why">{r.why}</p>
        {questions.map((q) => r.answers?.[q.id] && (
          <p key={q.id} className="muted"><strong>{q.label}</strong> {[].concat(r.answers[q.id]).join(', ')}</p>
        ))}
        <p className="muted">
          {r.email}, applied {showDate(r.appliedOn)}
          {r.invitedBy && `, invited by ${r.invitedBy}`}
        </p>
      </div>
      <div className="row">
        {r.status !== 'approved' && !closed && (
          <button type="button" className="btn sm dark" disabled={busy} aria-label={`Approve ${nameOf(r)}`} onClick={() => onDecide(r, 'approved')}>
            Approve
          </button>
        )}
        {r.status !== 'declined' && (
          <button type="button" className="btn sm" disabled={busy} aria-label={`${r.status === 'approved' ? 'Remove' : 'Decline'} ${nameOf(r)}`} onClick={() => onDecide(r, 'declined')}>
            {r.status === 'approved' ? 'Remove' : 'Decline'}
          </button>
        )}
        {onView && (
          <button type="button" className="back" aria-label={`View profile of ${nameOf(r)}`} onClick={() => onView(r.uid)}>
            View profile
          </button>
        )}
      </div>
    </li>
  )
}

function GoalCard({ tribeId, item, content, closed, busy, run, onDone }) {
  const { row, week, goal } = item
  const [comment, setComment] = useState('')
  const [returning, setReturning] = useState(false)
  const sentBack = goal.status === 'changes'
  const who = `${nameOf(row)}, week ${week}`

  async function judge(decision) {
    const res = await run(() => reviewGoal(tribeId, row.uid, week, { decision, comment, revision: goal.revision }))
    if (res) onDone(res)
  }

  return (
    <li className="tribe-card">
      <div>
        <h3>{nameOf(row)}</h3>
        <p><strong>Week {week}: {content.goal}</strong></p>
        <p className="muted">Done when: {content.passCriteria}</p>
        {goal.link ? (
          <p><a href={goal.link} target="_blank" rel="noreferrer">{goal.link}</a></p>
        ) : (
          <p>
            <button type="button" className="btn sm" disabled={busy} onClick={() => run(() => downloadGoalFile(tribeId, row.uid, week, goal.fileName))}>
              Download {goal.fileName}
            </button>
          </p>
        )}
        <p className="muted">Sent {showDate(goal.submittedOn)}</p>
        {sentBack && <p className="why">Sent back: {goal.comment}</p>}
        {closed && !sentBack && <p className="muted">Week {week} has closed. If you send this back, the student can’t resend it.</p>}
      </div>
      <span className={`tag${sentBack ? ' peach' : ''}`}>{sentBack ? 'Needs changes' : 'Waiting'}</span>
      <div className="row">
        {returning ? (
          <>
            <label className="field review-comment">
              <span>What should they change?</span>
              <textarea autoFocus rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
            </label>
            <button type="button" className="btn sm dark" disabled={busy || comment.trim().length < 3} aria-label={`Send back: ${who}`} onClick={() => judge('changes')}>
              Send back
            </button>
            <button type="button" className="btn sm" onClick={() => setReturning(false)}>Cancel</button>
          </>
        ) : (
          <>
            <button type="button" className="btn sm dark" disabled={busy} aria-label={`Approve ${who}`} onClick={() => judge('approved')}>
              {sentBack ? 'Approve instead' : 'Approve'}
            </button>
            {!sentBack && (
              <button type="button" className="btn sm" disabled={busy} aria-label={`Needs changes: ${who}`} onClick={() => setReturning(true)}>
                Needs changes
              </button>
            )}
          </>
        )}
      </div>
    </li>
  )
}

export function Review({ tribe, onTribe }) {
  const students = useStudents(tribe.id)
  const { data, busy, run, setData } = students
  const items = (data?.applications || [])
    .filter((row) => row.status === 'approved')
    .flatMap((row) => Object.entries(row.goals).map(([week, goal]) => ({ row, week: Number(week), goal })))
  const oldestFirst = (status) =>
    items
      .filter((i) => i.goal.status === status)
      .sort((a, b) => a.goal.submittedOn.localeCompare(b.goal.submittedOn) || a.week - b.week)
  const waiting = oldestFirst('pending')
  const sentBack = oldestFirst('changes')

  const card = (item) => (
    <GoalCard
      key={`${item.row.uid}-${item.week}-${item.goal.revision}`}
      tribeId={tribe.id}
      item={item}
      content={data.tribe.weeks[item.week - 1]}
      closed={item.week <= 2 && data.today > data.tribe.week2Deadline}
      busy={busy}
      run={run}
      onDone={(next) => {
        setData(next)
        onTribe({
          toReview: next.applications
            .filter((r) => r.status === 'approved')
            .reduce((n, r) => n + Object.values(r.goals).filter((g) => g.status === 'pending').length, 0),
        })
      }}
    />
  )

  return (
    <div className="stack">
      {data && <p role="status"><strong>{waiting.length} waiting for review.</strong> Oldest first.</p>}
      <Problem students={students} />
      {data && !waiting.length && <Empty title="Nothing waiting">New goals appear here when students send them.</Empty>}
      <ul className="tribe-list">{waiting.map(card)}</ul>
      {sentBack.length > 0 && (
        <>
          <h3>Sent back ({sentBack.length})</h3>
          <ul className="tribe-list">{sentBack.map(card)}</ul>
        </>
      )}
    </div>
  )
}

function Group({ title, rows, empty, action }) {
  return (
    <>
      <h3>{title}</h3>
      {!rows.length && <p className="muted">{empty}</p>}
      <ul className="tribe-list">
        {rows.map((r) => (
          <li key={r.uid} className="tribe-card">
            <div>
              <h3>{nameOf(r)}</h3>
              <p className="muted">{foundation(r)}</p>
            </div>
            {action && <div className="row">{action(r)}</div>}
          </li>
        ))}
      </ul>
    </>
  )
}

/** How many students each mentor has, with automatic assignment of the rest. */
function Mentors({ mentors, students, busy, onAuto }) {
  const load = (email) => students.filter((r) => r.mentorEmail === email).length
  const unassigned = students.filter((r) => !r.mentorEmail).length
  return (
    <div className="callout">
      <strong>{unassigned ? `${unassigned} without a mentor.` : 'Everyone has a mentor.'}</strong>
      <span>
        {mentors.map((m) => `${m.name} ${load(m.email)}`).join(', ') ||
          'Add mentors in Setup.'}
      </span>
      {unassigned > 0 && (
        <div>
          <button type="button" className="btn sm dark" disabled={busy || !mentors.length} onClick={onAuto}>
            Assign automatically
          </button>
        </div>
      )}
    </div>
  )
}

export function Shortlist({ tribe, unsaved, onTribe, onReview }) {
  const students = useStudents(tribe.id)
  const { data, busy, run, setData } = students
  const approved = (data?.applications || []).filter((r) => r.status === 'approved')
  const confirmed = data?.tribe.shortlistedAt
  const mentored = approved.filter((r) => (confirmed ? r.track === 'mentored' : r.qualifies))
  const rest = approved.filter((r) => !mentored.includes(r))
  const waiting = (data?.applications || []).filter((r) => r.status === 'applied').length

  async function change(action) {
    const res = await run(action)
    if (!res) return
    setData(res)
    const { shortlistedAt, signupOpen, approvedCount } = res.tribe
    onTribe({ shortlistedAt, signupOpen, approvedCount })
  }

  function confirm() {
    const extra = waiting ? ` ${waiting} waiting application(s) will be declined.` : ''
    if (window.confirm(`Confirm the shortlist? Students see their result at once and no new students can join.${extra} This can’t be undone.`)) {
      change(() => confirmShortlist(tribe.id))
    }
  }

  return (
    <div className="stack">
      <Problem students={students} />
      {unsaved && <p className="flash err">You have unsaved changes. Save them in Setup or Weeks to count them here.</p>}
      {data && (
        <>
          <p role="status">
            <strong>
              {confirmed
                ? `Confirmed on ${showDate(confirmed)}. ${mentored.length} in the mentor weeks.`
                : 'Students with week 1 and week 2 approved get the mentor weeks.'}
            </strong>
          </p>
          {!confirmed && (
            <>
              {data.blockers.length > 0 && (
                <ul className="callout yellove" role="status">
                  {data.blockers.map((b) => <li key={b}>{b}</li>)}
                </ul>
              )}
              <div className="row">
                <button type="button" className="btn dark" disabled={busy || data.blockers.length > 0} onClick={confirm}>
                  Confirm shortlist
                </button>
                {approved.some((r) => [1, 2].some((n) => r.goals[n]?.status === 'pending')) && (
                  <button type="button" className="btn" onClick={onReview}>Review waiting goals</button>
                )}
              </div>
            </>
          )}
          {confirmed && mentored.length > 0 && (
            <Mentors mentors={data.tribe.mentors} students={mentored} busy={busy} onAuto={() => change(() => autoAssignMentors(tribe.id))} />
          )}
          <Group
            title={`Mentor weeks (${mentored.length})`}
            rows={mentored}
            empty="No one yet."
            action={
              confirmed &&
              ((r) => (
                <label className="field mentor-pick">
                  <span>Mentor for {nameOf(r)}</span>
                  <select value={r.mentorEmail || ''} disabled={busy} onChange={(e) => change(() => setStudentMentor(tribe.id, r.uid, e.target.value))}>
                    <option value="">Not assigned</option>
                    {data.tribe.mentors.map((m) => <option key={m.email} value={m.email}>{m.name}</option>)}
                  </select>
                </label>
              ))
            }
          />
          <Group
            title={`Self-paced (${rest.length})`}
            rows={rest}
            empty="No one."
            action={
              confirmed &&
              ((r) => (
                <button
                  type="button"
                  className="btn sm"
                  disabled={busy}
                  aria-label={`Add ${nameOf(r)} to mentor weeks`}
                  onClick={() => window.confirm(`Give ${nameOf(r)} the mentor weeks?`) && change(() => addToShortlist(tribe.id, r.uid))}
                >
                  Add to mentor weeks
                </button>
              ))
            }
          />
        </>
      )}
    </div>
  )
}
