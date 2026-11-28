import { useEffect, useState } from 'react'
import { getRoleTrail, listTribes, saveTribe } from './api'
import { showDate } from './dates'
import { Applications, Review, Shortlist } from './TribeStudents'
import Finish from './TribeFinish'
import { STUDENT_APP } from './exports'

const ROLES = ['builders', 'hackers', 'creators', 'connectors', 'leaders', 'planners']
const roleName = (id) => id.charAt(0).toUpperCase() + id.slice(1)

function addDays(date, days) {
  if (!date) return ''
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const emptyWeek = () => ({ goal: '', passCriteria: '', items: [] })
const blankTribe = () => ({
  id: '',
  roleId: 'builders',
  startDate: '',
  week2Deadline: '',
  seats: 0,
  signupOpen: false,
  approvedCount: 0,
  mentors: [],
  weeks: [emptyWeek(), emptyWeek(), emptyWeek(), emptyWeek()],
})

/** A new draft with the same role, mentors and weekly content. Dates are chosen again. */
const copyOf = (tribe) => ({
  ...blankTribe(),
  roleId: tribe.roleId,
  seats: tribe.seats,
  mentors: structuredClone(tribe.mentors),
  weeks: structuredClone(tribe.weeks),
})

const weekReady = (w) => Boolean(w.goal && w.passCriteria)

function TribeList({ tribes, onEdit, onCopy }) {
  if (!tribes.length) {
    return (
      <div className="empty">
        <strong>No tribes yet</strong>
        <p>Create one, add its four weeks and mentors, then open signup.</p>
      </div>
    )
  }
  return (
    <ul className="tribe-list">
      {tribes.map((t) => (
        <li key={t.id} className="tribe-card">
          <div>
            <h3>{roleName(t.roleId)} tribe</h3>
            <p>Starts {showDate(t.startDate)}</p>
            <p className="muted">
              {t.approvedCount} of {t.seats} seats filled. {t.weeks.filter(weekReady).length} of 4 weeks ready.
            </p>
          </div>
          <span className={`tag${t.signupOpen ? ' mint' : ''}`}>
            {t.shortlistedAt ? 'Shortlisted' : t.signupOpen ? 'Signup open' : 'Signup closed'}
          </span>
          <div className="row">
            <button type="button" className="btn sm dark" onClick={() => onEdit(t)}>Edit</button>
            <button type="button" className="btn sm" onClick={() => onCopy(t)}>Copy</button>
          </div>
        </li>
      ))}
    </ul>
  )
}

function Setup({ tribe, patch }) {
  const slots = tribe.mentors.reduce((sum, m) => sum + (Number(m.slots) || 0), 0)
  const patchMentor = (i, change) =>
    patch({ mentors: tribe.mentors.map((m, n) => (n === i ? { ...m, ...change } : m)) })

  function setStart(startDate) {
    // Keep a hand-picked deadline; move it only while it still follows the day 12 default.
    const followsDefault = !tribe.week2Deadline || tribe.week2Deadline === addDays(tribe.startDate, 11)
    patch({ startDate, ...(followsDefault ? { week2Deadline: addDays(startDate, 11) } : {}) })
  }

  return (
    <div className="stack">
      <div className="grid two">
        <label className="field">
          <span>Role</span>
          <select value={tribe.roleId} disabled={Boolean(tribe.id)} onChange={(e) => patch({ roleId: e.target.value, weeks: tribe.weeks.map((w) => ({ ...w, items: w.items.filter((i) => !i.lessonId) })) })}>
            {ROLES.map((id) => <option key={id} value={id}>{roleName(id)}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Seats</span>
          <input type="number" min={tribe.approvedCount} max={500} value={tribe.seats} onChange={(e) => patch({ seats: e.target.value })} />
        </label>
        <label className="field">
          <span>Start date</span>
          <input type="date" required value={tribe.startDate} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          <span>Week 2 deadline</span>
          <input type="date" value={tribe.week2Deadline} min={addDays(tribe.startDate, 7)} max={addDays(tribe.startDate, 13)} onChange={(e) => patch({ week2Deadline: e.target.value })} />
        </label>
      </div>

      <h3>Mentors</h3>
      <p className="muted">Mentors sign in with this Google email at {STUDENT_APP}/#/mentor.</p>
      <p className={Number(tribe.seats) > slots ? 'flash err' : 'muted'} role="status">
        {slots} mentor slots for {Number(tribe.seats) || 0} seats.
        {Number(tribe.seats) > slots ? ' Add slots or lower seats before opening signup.' : ''}
      </p>
      {tribe.mentors.map((m, i) => (
        <div className="mentor-row" key={i}>
          <label className="field">
            <span>Name</span>
            <input value={m.name} onChange={(e) => patchMentor(i, { name: e.target.value })} />
          </label>
          <label className="field">
            <span>Google email</span>
            <input type="email" value={m.email} onChange={(e) => patchMentor(i, { email: e.target.value })} />
          </label>
          <label className="field">
            <span>Students</span>
            <input type="number" min={1} max={100} value={m.slots} onChange={(e) => patchMentor(i, { slots: e.target.value })} />
          </label>
          <button type="button" className="btn sm" aria-label={`Remove ${m.name || 'mentor'}`} onClick={() => patch({ mentors: tribe.mentors.filter((_, n) => n !== i) })}>
            Remove
          </button>
          <label className="field meet">
            <span>How and when to meet (their students see this)</span>
            <input maxLength={300} value={m.meet || ''} onChange={(e) => patchMentor(i, { meet: e.target.value })} placeholder="Saturdays 6 pm on Google Meet, link shared on WhatsApp" />
          </label>
        </div>
      ))}
      <div>
        <button type="button" className="btn sm" onClick={() => patch({ mentors: [...tribe.mentors, { name: '', email: '', meet: '', slots: 5 }] })}>
          Add mentor
        </button>
      </div>
    </div>
  )
}

function Weeks({ tribe, patch }) {
  const [index, setIndex] = useState(0)
  const [trail, setTrail] = useState({ roleId: '', version: 1, steps: [], error: '' })
  const week = tribe.weeks[index]

  useEffect(() => {
    let alive = true
    getRoleTrail(tribe.roleId)
      .then((d) => alive && setTrail({ roleId: tribe.roleId, version: d.role.version, steps: d.role.steps, error: '' }))
      .catch((e) => alive && setTrail({ roleId: tribe.roleId, version: 1, steps: [], error: e.message }))
    return () => {
      alive = false
    }
  }, [tribe.roleId])

  const patchWeek = (change) => patch({ weeks: tribe.weeks.map((w, n) => (n === index ? { ...w, ...change } : w)) })
  const patchItem = (i, change) => patchWeek({ items: week.items.map((it, n) => (n === i ? { ...it, ...change } : it)) })
  const addItem = (item) => patchWeek({ items: [...week.items, item] })

  function addLesson(stepId) {
    const step = trail.steps.find((s) => s.id === stepId)
    if (step) addItem({ title: step.title, lessonId: step.id, version: trail.version })
  }

  return (
    <div className="stack">
      <div className="roadmap-modes" role="group" aria-label="Week">
        {tribe.weeks.map((w, i) => (
          <button key={i} type="button" className={`btn sm${i === index ? ' dark' : ''}`} aria-pressed={i === index} onClick={() => setIndex(i)}>
            Week {i + 1} {weekReady(w) ? '✓' : ''}
          </button>
        ))}
      </div>

      <label className="field">
        <span>Week {index + 1} goal</span>
        <input maxLength={200} value={week.goal} onChange={(e) => patchWeek({ goal: e.target.value })} placeholder="One thing the student makes or does" />
      </label>
      <label className="field">
        <span>Pass criteria</span>
        <textarea rows={3} maxLength={1000} value={week.passCriteria} onChange={(e) => patchWeek({ passCriteria: e.target.value })} placeholder="What must be true for you to approve it" />
      </label>

      <h3>Learning items</h3>
      {!week.items.length && <p className="muted">No items yet. Add a lesson or a link.</p>}
      {week.items.map((item, i) => (
        <div className="item-row" key={i}>
          <label className="field">
            <span>{item.lessonId ? 'Lesson title' : 'Link title'}</span>
            <input value={item.title} onChange={(e) => patchItem(i, { title: e.target.value })} />
          </label>
          {item.lessonId ? (
            <p className="muted">Lesson: {trail.steps.find((s) => s.id === item.lessonId)?.title || item.lessonId}</p>
          ) : (
            <label className="field">
              <span>Web address</span>
              <input type="url" value={item.url} onChange={(e) => patchItem(i, { url: e.target.value })} placeholder="https://" />
            </label>
          )}
          <button type="button" className="btn sm" aria-label={`Remove ${item.title || 'item'}`} onClick={() => patchWeek({ items: week.items.filter((_, n) => n !== i) })}>
            Remove
          </button>
        </div>
      ))}
      {week.items.length < 12 && (
        <div className="row add-row">
          <button type="button" className="btn sm" onClick={() => addItem({ title: '', url: '' })}>Add link</button>
          <label className="field">
            <span>Add a lesson</span>
            <select value="" disabled={trail.roleId !== tribe.roleId || !trail.steps.length} onChange={(e) => addLesson(e.target.value)}>
              <option value="">Choose a {roleName(tribe.roleId)} lesson</option>
              {trail.steps.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </label>
        </div>
      )}
      {trail.error && <p className="flash err" role="alert">Lessons didn’t load: {trail.error}</p>}
    </div>
  )
}

export default function ProgramAdmin() {
  const [tribes, setTribes] = useState(null)
  const [draft, setDraft] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [view, setView] = useState('setup')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  function load() {
    return listTribes()
      .then((d) => {
        setTribes(d.tribes)
        setError('')
      })
      .catch((e) => setError(e.message))
  }
  useEffect(() => {
    load()
  }, [])

  function edit(tribe, isCopy = false) {
    setDraft(tribe)
    setDirty(isCopy)
    setView('setup')
    setError('')
    setMessage(isCopy ? 'Copied. Choose a start date, then save.' : '')
  }

  function patch(change) {
    setDraft((cur) => ({ ...cur, ...change }))
    setDirty(true)
    setMessage('')
    setError('')
  }

  async function save(signupOpen) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { tribe } = await saveTribe(draft.id, { ...draft, signupOpen })
      setDraft(tribe)
      setDirty(false)
      setMessage(signupOpen === draft.signupOpen ? 'Saved.' : signupOpen ? 'Saved. Signup is open.' : 'Saved. Signup is closed.')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  // Approvals and the shortlist are saved at once, so they don't count as unsaved edits.
  function tribeChanged(change) {
    setDraft((cur) => ({ ...cur, ...change }))
    load()
  }

  function back() {
    if (dirty && !window.confirm('Leave without saving your changes?')) return
    setDraft(null)
    setError('')
    setMessage('')
  }

  return (
    <section className="program-admin stack">
      {!draft && (
        <>
          {error && (
            <div className="flash err" role="alert">
              <div>{error}</div>
              <button type="button" className="btn sm" onClick={load}>Try again</button>
            </div>
          )}
          {!tribes && !error && <p className="muted" aria-busy="true">Loading tribes…</p>}
          {tribes && (
            <>
              <div>
                <button type="button" className="btn dark" onClick={() => edit(blankTribe())}>New tribe</button>
              </div>
              <TribeList tribes={tribes} onEdit={(t) => edit(t)} onCopy={(t) => edit(copyOf(t), true)} />
            </>
          )}
        </>
      )}

      {draft && (
        <form
          className="stack"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            save(draft.signupOpen)
          }}
        >
          <div className="row">
            <button type="button" className="btn sm" onClick={back}>← All tribes</button>
            <h2>{roleName(draft.roleId)} tribe</h2>
            <span className={`tag${draft.signupOpen ? ' mint' : ''}`}>{draft.signupOpen ? 'Signup open' : 'Signup closed'}</span>
          </div>
          <div className="roadmap-modes" role="group" aria-label="Edit">
            <button type="button" className={`btn sm${view === 'setup' ? ' dark' : ''}`} aria-pressed={view === 'setup'} onClick={() => setView('setup')}>Setup</button>
            <button type="button" className={`btn sm${view === 'weeks' ? ' dark' : ''}`} aria-pressed={view === 'weeks'} onClick={() => setView('weeks')}>Weeks</button>
            {draft.id &&
              [['applications', 'Applications'], ['review', 'Review'], ['shortlist', 'Shortlist'], ['finish', 'Finish']].map(([id, label]) => (
                <button key={id} type="button" className={`btn sm${view === id ? ' dark' : ''}`} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
              ))}
          </div>

          {view === 'setup' && <Setup tribe={draft} patch={patch} />}
          {view === 'weeks' && <Weeks tribe={draft} patch={patch} />}
          {view === 'applications' && <Applications tribe={draft} onTribe={tribeChanged} />}
          {view === 'review' && <Review tribe={draft} />}
          {view === 'shortlist' && <Shortlist tribe={draft} unsaved={dirty} onTribe={tribeChanged} />}
          {view === 'finish' && <Finish tribe={draft} />}

          {error && <p className="flash err" role="alert">{error}</p>}
          {message && <p className="flash ok" role="status">{message}</p>}
          {(view === 'setup' || view === 'weeks') && (
            <div className="roadmap-actions">
              <button type="submit" className="btn dark" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
              {!draft.shortlistedAt && (
                <button type="button" className="btn" disabled={busy} onClick={() => save(!draft.signupOpen)}>
                  {draft.signupOpen ? 'Save and close signup' : 'Save and open signup'}
                </button>
              )}
            </div>
          )}
        </form>
      )}
    </section>
  )
}
