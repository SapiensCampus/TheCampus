import { useCallback, useEffect, useState } from 'react'
import { downloadAsMentor, fetchMentorHome, reviewAsMentor } from '../lib/api'
import { auth, googleProvider, signInWithPopup } from '../firebase'
import { useSession } from '../lib/session'
import { day, roleName } from '../lib/format'
import { Header } from '../components/Chrome'
import LufyLoader from '../components/LufyLoader'

const STATUS = { pending: 'Waiting for review', approved: 'Approved', changes: 'Needs changes' }
const MENTOR_WEEKS = [3, 4]

function SignIn() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Signs in without the student onboarding redirect: mentors stay on this page.
  async function google() {
    setBusy(true)
    setError('')
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p>Use the Google account your tribe admin added.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="button" className="btn dark lg block" disabled={busy} aria-busy={Boolean(busy)} onClick={google}>
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
    </>
  )
}

function Work({ tribeId, uid, week, goal }) {
  const [error, setError] = useState('')
  if (goal.link) return <p><a href={goal.link} target="_blank" rel="noreferrer">{goal.link}</a></p>
  return (
    <>
      <p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError('')
            downloadAsMentor(tribeId, uid, week, goal.fileName).catch((e) => setError(e.message))
          }}
        >
          Download {goal.fileName}
        </button>
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  )
}

function ReviewCard({ tribe, student, week, onDone }) {
  const goal = student.goals[week]
  const content = tribe.weeks[week - 1]
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function judge(decision) {
    setBusy(true)
    setError('')
    try {
      onDone(await reviewAsMentor(tribe.id, student.uid, week, { decision, comment, revision: goal.revision }))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <li className="pg-status">
      <h3>{student.name}, week {week}</h3>
      <p><strong>{content.goal}</strong></p>
      <p>Done when: {content.passCriteria}</p>
      <Work tribeId={tribe.id} uid={student.uid} week={week} goal={goal} />
      <p className="muted">Sent {day(goal.submittedOn)}</p>
      <label className="field">
        <span className="field-label">Your feedback</span>
        <textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {comment.trim().length < 3 && <p className="muted">Write feedback to send it back.</p>}
      <div className="switch">
        <button type="button" className="btn dark" disabled={busy} aria-busy={Boolean(busy)} onClick={() => judge('approved')}>Approve</button>
        <button type="button" className="btn" disabled={busy || comment.trim().length < 3} aria-busy={Boolean(busy)} onClick={() => judge('changes')}>Needs changes</button>
      </div>
    </li>
  )
}

function Student({ tribe, student }) {
  return (
    <li className="pg-status">
      <h3>{student.name}</h3>
      <p><a href={`mailto:${student.email}`}>{student.email}</a></p>
      {student.pathTitle && <p>Path: {student.pathTitle}</p>}
      {tribe.weeks.map((content, i) => {
        const week = i + 1
        const goal = student.goals[week]
        if (!goal) return <p key={week} className="muted">Week {week}: not sent</p>
        return (
          <details key={week}>
            <summary>Week {week}: {STATUS[goal.status]}</summary>
            <p><strong>{content.goal}</strong></p>
            {goal.comment && <p className="comment">{goal.comment}</p>}
            <Work tribeId={tribe.id} uid={student.uid} week={week} goal={goal} />
          </details>
        )
      })}
    </li>
  )
}

function Tribe({ tribe, onDone }) {
  const waiting = tribe.students
    .flatMap((student) => MENTOR_WEEKS.filter((w) => student.goals[w]?.status === 'pending').map((week) => ({ student, week })))
    .sort((a, b) => a.student.goals[a.week].submittedOn.localeCompare(b.student.goals[b.week].submittedOn))

  return (
    <section className="week" aria-label={`${roleName(tribe.roleId)} tribe`}>
      <h2>{roleName(tribe.roleId)} tribe</h2>
      <p>{tribe.title ? `${tribe.title}, from ${day(tribe.startDate)}` : `Starts ${day(tribe.startDate)}`}</p>
      {!tribe.students.length ? (
        <p className="muted">No students are assigned to you yet.</p>
      ) : (
        <>
          <h3>Waiting for your review ({waiting.length})</h3>
          {!waiting.length && <p className="muted">Nothing to review right now.</p>}
          <ul className="mentor-list">
            {waiting.map(({ student, week }) => (
              <ReviewCard
                key={`${student.uid}-${week}-${student.goals[week].revision}`}
                tribe={tribe}
                student={student}
                week={week}
                onDone={onDone}
              />
            ))}
          </ul>
          <h3>Your students ({tribe.students.length})</h3>
          <ul className="mentor-list">
            {tribe.students.map((s) => <Student key={s.uid} tribe={tribe} student={s} />)}
          </ul>
        </>
      )}
    </section>
  )
}

function Home({ email }) {
  const [tribes, setTribes] = useState(null)
  const [error, setError] = useState('')

  const show = (data) => {
    setTribes(data.tribes)
    setError('')
  }
  const load = useCallback(() => fetchMentorHome().then(show).catch((e) => setError(e.message)), [])
  useEffect(() => {
    load()
  }, [load])

  return (
    <>
      {error && (
        <>
          <p className="form-error" role="alert">{error}</p>
          <button type="button" className="btn dark" onClick={load}>Try again</button>
        </>
      )}
      {!tribes && !error && (
        <div className="inline-loading" aria-busy="true">
          <LufyLoader size={88} label="Loading your students" />
          <p className="muted" aria-hidden="true">Loading your students…</p>
        </div>
      )}
      {tribes && !tribes.length && (
        <p>No tribe lists {email} as a mentor. Ask your tribe admin to add this email.</p>
      )}
      {(tribes || []).map((t) => <Tribe key={t.id} tribe={t} onDone={show} />)}
    </>
  )
}

/** Open to anyone signed in; the server only returns students assigned to their email. */
export default function Mentor() {
  const { user } = useSession()
  return (
    <>
      <Header login={false} />
      <main className="pad program">
        <h1>Mentor page</h1>
        {user ? <Home key={user.uid} email={user.email} /> : <SignIn />}
      </main>
    </>
  )
}
