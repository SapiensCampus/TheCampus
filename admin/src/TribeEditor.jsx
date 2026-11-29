import { useState } from 'react'
import { addTribe, saveTribe } from './api'
import { addDays, roleAvatar, roleName, showDate, weekReady } from './dates'
import { Applications, Review, Shortlist } from './TribeStudents'
import Finish from './TribeFinish'
import { STUDENT_APP } from './exports'

function Setup({ tribe, patch }) {
  const patchMentor = (i, change) =>
    patch({ mentors: tribe.mentors.map((m, n) => (n === i ? { ...m, ...change } : m)) })

  return (
    <div className="stack">
      <div className="grid two">
        <label className="field">
          <span>Seats</span>
          <input type="number" min={tribe.approvedCount} max={500} value={tribe.seats} onChange={(e) => patch({ seats: e.target.value })} />
        </label>
        <label className="field">
          <span>Week 2 deadline</span>
          <input type="date" value={tribe.week2Deadline} min={addDays(tribe.startDate, 7)} max={addDays(tribe.startDate, 13)} onChange={(e) => patch({ week2Deadline: e.target.value })} />
        </label>
      </div>

      <h3>Mentors</h3>
      <p className="muted">Mentors sign in with this Google email at {STUDENT_APP}/#/mentor.</p>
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
        <button type="button" className="btn sm" onClick={() => patch({ mentors: [...tribe.mentors, { name: '', email: '', meet: '' }] })}>
          Add mentor
        </button>
      </div>
    </div>
  )
}

function Weeks({ tribe, patch, index, onIndex: setIndex }) {
  // Lessons saved by the old roadmaps are gone; only links remain.
  const week = { ...tribe.weeks[index], items: tribe.weeks[index].items.filter((item) => !item.lessonId) }
  const patchWeek = (change) => patch({ weeks: tribe.weeks.map((w, n) => (n === index ? { ...w, ...change } : w)) })
  const patchItem = (i, change) => patchWeek({ items: week.items.map((it, n) => (n === i ? { ...it, ...change } : it)) })

  return (
    <div className="stack">
      <div className="mode-tabs" role="group" aria-label="Week">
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
      {!week.items.length && <p className="muted">No items yet. Add a link.</p>}
      {week.items.map((item, i) => (
        <div className="item-row" key={i}>
          <label className="field">
            <span>Link title</span>
            <input value={item.title} onChange={(e) => patchItem(i, { title: e.target.value })} />
          </label>
          <label className="field">
            <span>Web address</span>
            <input type="url" value={item.url} onChange={(e) => patchItem(i, { url: e.target.value })} placeholder="https://" />
          </label>
          <button type="button" className="btn sm" aria-label={`Remove ${item.title || 'item'}`} onClick={() => patchWeek({ items: week.items.filter((_, n) => n !== i) })}>
            Remove
          </button>
        </div>
      ))}
      {week.items.length < 12 && (
        <div>
          <button type="button" className="btn sm" onClick={() => patchWeek({ items: [...week.items, { title: '', url: '' }] })}>Add link</button>
        </div>
      )}
    </div>
  )
}

const VIEWS = [
  ['setup', 'Setup'],
  ['weeks', 'Weeks'],
  // Applications are handled on the program page; only an older tribe without a program needs them here.
  ['applications', 'Applications'],
  ['review', 'Review'],
  ['shortlist', 'Shortlist'],
  ['finish', 'Finish'],
]

export default function TribeEditor({ tribe, initialView = 'setup', onBack, onChanged }) {
  const [draft, setDraft] = useState(tribe)
  const [dirty, setDirty] = useState(!tribe.id)
  const [view, setView] = useState(initialView)
  const [week, setWeek] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // What the server requires before students may see the tribe.
  const missing = [
    ...(Number(draft.seats) >= 1 ? [] : [{ label: 'Set at least 1 seat', view: 'setup' }]),
    ...draft.weeks.flatMap((w, i) => (weekReady(w) ? [] : [{ label: `Week ${i + 1}: goal and pass criteria`, view: 'weeks', week: i }])),
  ]
  const editing = view === 'setup' || view === 'weeks'

  function patch(change) {
    setDraft((cur) => ({ ...cur, ...change }))
    setDirty(true)
    setMessage('')
    setError('')
  }

  // Approvals, reviews and the shortlist are saved at once, so they don't count as unsaved edits.
  function tribeChanged(change) {
    setDraft((cur) => ({ ...cur, ...change }))
    onChanged()
  }

  async function save(signupOpen) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const body = { ...draft, signupOpen }
      const { tribe: saved } = draft.id ? await saveTribe(draft.id, body) : await addTribe(draft.programId, body)
      setDraft({ ...saved, toReview: draft.toReview })
      setDirty(false)
      setMessage(signupOpen === draft.signupOpen ? 'Saved.' : signupOpen ? 'Saved. Approved students can see this tribe.' : 'Saved. Hidden from students.')
      onChanged()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  function back() {
    if (dirty && !window.confirm('Leave without saving your changes?')) return
    onBack()
  }

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        save(draft.signupOpen)
      }}
    >
      <div>
        <button type="button" className="back" onClick={back}>← {draft.programTitle || 'All programs'}</button>
      </div>
      <header className={`tribe-head ${draft.roleId}`}>
        <img src={roleAvatar(draft.roleId)} alt="" width="56" height="56" />
        <div>
          <h2>{roleName(draft.roleId)} tribe</h2>
          <p>{draft.endDate ? `${showDate(draft.startDate)} to ${showDate(draft.endDate)}` : `Starts ${showDate(draft.startDate)}`}</p>
        </div>
        <span className={`tag${draft.signupOpen ? ' mint' : ''}`}>{draft.shortlistedAt ? 'Shortlisted' : draft.signupOpen ? 'Open to students' : 'Hidden'}</span>
      </header>
      <div className="mode-tabs" role="group" aria-label="Tribe">
        {VIEWS.filter(([id]) =>
          id === 'setup' || id === 'weeks' ? true : Boolean(draft.id) && (id !== 'applications' || !draft.programId)
        ).map(([id, label]) => (
          <button key={id} type="button" className={`btn sm${view === id ? ' dark' : ''}`} aria-pressed={view === id} onClick={() => setView(id)}>
            {label}
            {id === 'review' && draft.toReview > 0 ? ` ${draft.toReview}` : ''}
          </button>
        ))}
      </div>

      {editing && !draft.signupOpen && !draft.shortlistedAt && missing.length > 0 && (
        <div className="callout yellove">
          <strong>Finish these to open the tribe to students</strong>
          <div className="row">
            {missing.map((m) => (
              <button
                key={m.label}
                type="button"
                className="chip"
                onClick={() => {
                  setView(m.view)
                  if (m.week !== undefined) setWeek(m.week)
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {view === 'setup' && <Setup tribe={draft} patch={patch} />}
      {view === 'weeks' && <Weeks tribe={draft} patch={patch} index={week} onIndex={setWeek} />}
      {view === 'applications' && <Applications tribe={draft} onTribe={tribeChanged} />}
      {view === 'review' && <Review tribe={draft} onTribe={tribeChanged} />}
      {view === 'shortlist' && <Shortlist tribe={draft} unsaved={dirty} onTribe={tribeChanged} onReview={() => setView('review')} />}
      {view === 'finish' && <Finish tribe={draft} />}

      {error && <p className="flash err" role="alert">{error}</p>}
      {(editing || dirty) && (
        <div className="save-bar">
          <p role="status">{!draft.id ? 'Not added yet.' : dirty ? 'Unsaved changes.' : message || 'All changes saved.'}</p>
          <button type="submit" className="btn sm dark" disabled={busy || !dirty}>{busy ? 'Saving…' : draft.id ? 'Save' : 'Add tribe'}</button>
          {!draft.shortlistedAt && (
            <button type="button" className="btn sm" disabled={busy || (!draft.signupOpen && missing.length > 0)} onClick={() => save(!draft.signupOpen)}>
              {draft.signupOpen ? 'Save and hide from students' : 'Save and open to students'}
            </button>
          )}
        </div>
      )}
    </form>
  )
}
