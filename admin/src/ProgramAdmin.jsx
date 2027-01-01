import { useEffect, useRef, useState } from 'react'
import { faqToText, textToFaq } from './faq'
import { addTribe, decideApplication, listColleges, listProgramApplications, listPrograms, saveProgram } from './api'
import { addDays, programPhase, roleAvatar, roleName, showDate, weekReady } from './dates'
import TribeEditor from './TribeEditor'
import { UserDetail } from './UsersAdmin'
import { ApplicationRow, Empty, Problem } from './TribeStudents'
import { useStudents } from './useStudents'
import { Pager, usePage } from './ui'

const ROLES = ['builders', 'hackers', 'creators', 'connectors', 'leaders', 'planners']

const TYPES = [['short', 'Short answer'], ['long', 'Long answer'], ['one', 'Choose one'], ['many', 'Choose multiple']]

/** The extra questions students answer when they apply, like a Google Form. */
function QuestionsEditor({ questions, onChange }) {
  const set = (i, patch) => onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const move = (i, d) => {
    const next = [...questions]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange(next)
  }
  return (
    <div className="stack">
      {questions.map((q, i) => (
        <fieldset key={q.id || i} className="stack">
          <label className="field">
            <span>Question {i + 1}</span>
            <input maxLength={200} value={q.label} onChange={(e) => set(i, { label: e.target.value })} />
          </label>
          <div className="row">
            <select aria-label="Answer type" value={q.type} onChange={(e) => set(i, { type: e.target.value })}>
              {TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <label><input type="checkbox" checked={q.required} onChange={(e) => set(i, { required: e.target.checked })} /> Required</label>
            <button type="button" className="btn sm" disabled={!i} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
            <button type="button" className="btn sm" disabled={i === questions.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
            <button type="button" className="btn sm" onClick={() => onChange(questions.filter((_, j) => j !== i))}>Remove</button>
          </div>
          {(q.type === 'one' || q.type === 'many') && (
            <label className="field">
              <span>Choices, one per line</span>
              <textarea rows={4} value={q.optionsText ?? q.options.join('\n')} onChange={(e) => set(i, { optionsText: e.target.value })} />
            </label>
          )}
        </fieldset>
      ))}
      <button type="button" className="btn sm" disabled={questions.length >= 20} onClick={() => onChange([...questions, { label: '', type: 'short', options: [], required: false }])}>
        Add question
      </button>
    </div>
  )
}

/** Turns the editor's rows into what the server stores. */
const cleanQuestions = (list) =>
  list.map(({ optionsText, ...q }) => ({
    ...q,
    options: optionsText === undefined ? q.options : optionsText.split('\n').map((o) => o.trim()).filter(Boolean),
  }))

const emptyWeek = () => ({ goal: '', passCriteria: '', items: [] })
const blankTribe = (program, roleId, approved = 0) => ({
  id: '',
  programId: program.id,
  programTitle: program.title,
  roleId,
  startDate: program.startDate,
  endDate: program.endDate,
  week2Deadline: addDays(program.startDate, 11),
  seats: approved,
  signupOpen: false,
  approvedCount: approved,
  mentors: [],
  weeks: [emptyWeek(), emptyWeek(), emptyWeek(), emptyWeek()],
})

/** A new draft in `program` with an earlier tribe's mentors and weekly content. */
const copyOf = (program, source, approved) => ({
  ...blankTribe(program, source.roleId, approved),
  seats: Math.max(source.seats, approved),
  mentors: structuredClone(source.mentors),
  weeks: structuredClone(source.weeks),
})

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const readyWeeks = (t) => t.weeks.filter(weekReady).length
const stateOf = (t) => {
  if (!t) return 'No tribe yet'
  if (t.shortlistedAt) return 'Shortlisted'
  if (t.signupOpen) return 'Open to students'
  return readyWeeks(t) === 4 ? 'Hidden, weeks ready' : `Hidden, ${readyWeeks(t)} of 4 weeks ready`
}
const PHASE_TONE = { 'Taking applications': ' mint', Running: ' yellove', Finished: '' }

/**
 * Title, dates and the wording the public site shows. The end date follows four weeks after the start until you
 * choose another. A new program starts with the previous program's wording.
 */
function ProgramForm({ program, previous, onSaved, onClose }) {
  const words = program || previous
  const [title, setTitle] = useState(program?.title || '')
  const [name, setName] = useState(words?.name || '')
  const [tagline, setTagline] = useState(words?.tagline || '')
  const [faq, setFaq] = useState(faqToText(words?.faq))
  const [questions, setQuestions] = useState(program?.questions || previous?.questions || [])
  const [startDate, setStart] = useState(program?.startDate || '')
  const [endDate, setEnd] = useState(program?.endDate || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  function changeStart(next) {
    if (!endDate || endDate === addDays(startDate, 27)) setEnd(addDays(next, 27))
    setStart(next)
    setMessage('')
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const faqItems = textToFaq(faq)
      const unanswered = faqItems.find((item) => !item.a)
      if (unanswered) throw new Error(`Add an answer under “${unanswered.q}”, on the next line.`)
      const res = await saveProgram(program?.id || '', { title, startDate, endDate, name, tagline, faq: faqItems, questions: cleanQuestions(questions) })
      setMessage(program ? 'Saved. Its tribes now use these dates.' : '')
      await onSaved(res.program)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack program-form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Program title</span>
        <input autoFocus maxLength={80} value={title} onChange={(e) => { setTitle(e.target.value); setMessage('') }} placeholder="January 2027 mentorship" />
      </label>
      <div className="grid two">
        <label className="field">
          <span>Start date</span>
          <input type="date" value={startDate} onChange={(e) => changeStart(e.target.value)} />
        </label>
        <label className="field">
          <span>End date</span>
          <input type="date" value={endDate} min={addDays(startDate, 27)} onChange={(e) => { setEnd(e.target.value); setMessage('') }} />
        </label>
      </div>
      <p className="muted">Students can apply up to the start date.</p>
      <h3>On the public site</h3>
      <p className="muted">The newest program’s wording shows on Discover, the quiz result and home. Leave a field empty to use the site’s default.</p>
      <label className="field">
        <span>Program name</span>
        <input maxLength={40} value={name} onChange={(e) => { setName(e.target.value); setMessage('') }} placeholder="MentorSapiens" />
      </label>
      <label className="field">
        <span>One-line pitch</span>
        <input maxLength={160} value={tagline} onChange={(e) => { setTagline(e.target.value); setMessage('') }} placeholder="A free 4-week mentorship for your role…" />
      </label>
      <label className="field">
        <span>FAQ (up to 10)</span>
        <textarea rows={10} value={faq} onChange={(e) => { setFaq(e.target.value); setMessage('') }} placeholder={'Who mentors me?\nAlumni and working professionals from the community.\n\nHow much time does it take?\nAbout 5–8 hours a week.'} />
        <small className="muted">Question on one line, answer below it, a blank line before the next question.</small>
      </label>
      <h3>Application form</h3>
      <p className="muted">Extra questions students answer when they apply. They always also say why they want the role.</p>
      <QuestionsEditor questions={questions} onChange={(q) => { setQuestions(q); setMessage('') }} />
      {error && <p className="flash err" role="alert">{error}</p>}
      {message && <p className="flash ok" role="status">{message}</p>}
      <div className="row">
        <button type="submit" className="btn dark" disabled={busy}>
          {busy ? 'Saving…' : program ? 'Save program' : 'Create program'}
        </button>
        <button type="button" className="btn" onClick={onClose}>{program ? 'Close' : 'Cancel'}</button>
      </div>
    </form>
  )
}

/** One of the program's six places: its tribe, who applied for it, and the next thing to do. */
function RoleTile({ roleId, tribe, applications, children, onShow }) {
  const applied = applications.length
  const waiting = applications.filter((a) => a.status === 'applied').length
  const approved = applications.filter((a) => a.status === 'approved').length
  return (
    <li className={`role-tile ${roleId}${tribe ? '' : ' vacant'}`}>
      <div className="role-top">
        <img src={roleAvatar(roleId)} alt="" width="48" height="48" />
        <div>
          <h3>{roleName(roleId)}</h3>
          <p>{stateOf(tribe)}</p>
        </div>
      </div>
      <div className="role-body">
        <p>
          <strong>{plural(applied, 'application')}</strong>
          <br />
          {tribe ? `${tribe.approvedCount} of ${tribe.seats} seats filled` : `${approved} approved`}
        </p>
        <div className="row">
          {waiting > 0 && (
            <button type="button" className="chip" aria-label={`Show ${waiting} waiting for ${roleName(roleId)}`} onClick={() => onShow(roleId)}>
              {waiting} waiting
            </button>
          )}
          {children}
        </div>
      </div>
    </li>
  )
}

const FILTERS = [
  ['applied', 'Waiting'],
  ['approved', 'Approved'],
  ['declined', 'Declined'],
  ['', 'All'],
]

/** Everyone who applied to this program. Approval works before the role has a tribe. */
function ProgramApplications({ program, students, filter, onFilter, colleges, onChanged }) {
  const { data, busy, run, load } = students
  const [profile, setProfile] = useState('')
  const [done, setDone] = useState('')
  const rows = data?.applications || []
  const inRole = rows.filter((r) => !filter.role || r.roleId === filter.role)
  // Until a choice is made, show who is waiting, or everyone when nobody is.
  const status = filter.status ?? (inRole.some((r) => r.status === 'applied') ? 'applied' : '')
  const shown = inRole.filter((r) => !status || r.status === status)
  const page = usePage(shown)

  async function decide(row, decision) {
    const name = row.name || row.email
    if (row.status === 'approved' && !window.confirm(`Remove ${name} from this program?`)) return
    setDone('')
    if (!(await run(() => decideApplication(row.tribeId, row.uid, decision)))) return
    // Stay on the list being worked through.
    onFilter({ ...filter, status })
    await load()
    await onChanged()
    setDone(`${name} ${decision}.`)
  }

  return (
    <section className="stack" id="applications" aria-labelledby="applications-h">
      <h3 id="applications-h">Applications</h3>
      <Problem students={students} />
      {data && !rows.length && <Empty title="No applications yet">Students can apply from now until the start date.</Empty>}
      {rows.length > 0 && (
        <div className="filters">
          <div className="mode-tabs" role="group" aria-label="Status">
            {FILTERS.map(([id, label]) => (
              <button key={label} type="button" className={`btn sm${status === id ? ' dark' : ''}`} aria-pressed={status === id} onClick={() => { onFilter({ ...filter, status: id }); page.reset() }}>
                {label} {inRole.filter((r) => !id || r.status === id).length}
              </button>
            ))}
          </div>
          <label className="role-filter">
            <span>Role</span>
            <select value={filter.role} onChange={(e) => { onFilter({ role: e.target.value }); page.reset() }}>
              <option value="">All roles</option>
              {ROLES.map((id) => <option key={id} value={id}>{roleName(id)}</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="done-note" role="status">{done}</p>
      {rows.length > 0 && !shown.length && (
        <p className="muted">
          {status === 'applied' ? 'No one is waiting' : 'No applications here'}
          {filter.role ? ` for ${roleName(filter.role)}` : ''}.
        </p>
      )}
      {shown.length > 0 && (
        <ul className="app-list">
          {page.rows.map((r) => (
            <ApplicationRow
              key={`${r.tribeId}-${r.uid}`}
              row={r}
              role={r.roleId}
              college={colleges[r.collegeId] || r.collegeId}
              closed={Boolean(program.tribes.find((t) => t.id === r.tribeId)?.shortlistedAt)}
              busy={busy}
              onDecide={decide}
              onView={setProfile}
              questions={program.questions}
            />
          ))}
        </ul>
      )}
      {shown.length > 0 && <Pager {...page.pager} busy={busy} />}
      {profile && <UserDetail key={profile} uid={profile} onClose={() => setProfile('')} />}
    </section>
  )
}

/** The six role places, then the applications. */
function ProgramPage({ program, data, colleges, onOpen, onSaved, onBack }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [filter, setFilter] = useState({ role: '' })
  const list = useRef(null)
  const students = useStudents(program.id, listProgramApplications)
  const rows = students.data?.applications || []
  const earlier = [...data.programs.filter((p) => p.id !== program.id).flatMap((p) => p.tribes), ...data.loose]
  const phase = programPhase(program)

  function showWaiting(role) {
    setFilter({ role, status: 'applied' })
    list.current.scrollIntoView({ block: 'start' })
  }

  async function move(tribe) {
    const from = showDate(tribe.startDate)
    if (!window.confirm(`Move the ${roleName(tribe.roleId)} tribe that starts ${from} into ${program.title}? It takes this program’s dates. Its students stay.`)) return
    setBusy(true)
    setError('')
    try {
      await addTribe(program.id, { adopt: tribe.id })
      await onSaved(program)
      await students.load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div>
        <button type="button" className="back" onClick={onBack}>← All programs</button>
      </div>
      <header className="program-head banner hero">
        <div>
          <h2>{program.title}</h2>
          <p>{showDate(program.startDate)} to {showDate(program.endDate)}</p>
        </div>
        <span className={`tag${PHASE_TONE[phase]}`}>{phase}</span>
        {!editing && (
          <button type="button" className="btn sm" onClick={() => setEditing(true)}>Edit title and dates</button>
        )}
      </header>
      {editing && <ProgramForm program={program} onSaved={onSaved} onClose={() => setEditing(false)} />}
      {error && <p className="flash err" role="alert">{error}</p>}

      <ul className="role-board" aria-label="Tribes, one for each role">
        {ROLES.map((roleId) => {
          const tribe = program.tribes.find((t) => t.roleId === roleId)
          const mine = rows.filter((r) => r.roleId === roleId)
          const approved = mine.filter((r) => r.status === 'approved').length
          const source = earlier.filter((t) => t.roleId === roleId).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
          const name = `${roleName(roleId)} tribe`
          return (
            <RoleTile key={roleId} roleId={roleId} tribe={tribe} applications={mine} onShow={showWaiting}>
              {tribe ? (
                <>
                  {tribe.toReview > 0 && (
                    <button type="button" className="chip" onClick={() => onOpen(tribe, 'review')}>
                      {plural(tribe.toReview, 'goal')} to review
                    </button>
                  )}
                  <button type="button" className="btn sm dark" aria-label={`Open ${name}`} onClick={() => onOpen(tribe)}>Open tribe</button>
                </>
              ) : (
                <>
                  <button type="button" className="btn sm dark" aria-label={`Add ${name}`} onClick={() => onOpen(blankTribe(program, roleId, approved))}>Add tribe</button>
                  {source && (
                    <button type="button" className="btn sm" onClick={() => onOpen(copyOf(program, source, approved))}>
                      Copy from {source.programTitle || showDate(source.startDate)}
                    </button>
                  )}
                  {data.loose.filter((t) => t.roleId === roleId).map((t) => (
                    <button key={t.id} type="button" className="btn sm" disabled={busy} onClick={() => move(t)}>
                      Move tribe from {showDate(t.startDate)} here
                    </button>
                  ))}
                </>
              )}
            </RoleTile>
          )
        })}
      </ul>

      <div ref={list} className="anchor">
        <ProgramApplications
          program={program}
          students={students}
          filter={filter}
          onFilter={setFilter}
          colleges={colleges}
          onChanged={() => onSaved(program)}
        />
      </div>
    </>
  )
}

/** A program in the list. The strip has one slot per role, filled once that tribe exists. */
function ProgramCard({ program, onOpen }) {
  const phase = programPhase(program)
  const toReview = program.tribes.reduce((n, t) => n + (t.toReview || 0), 0)
  return (
    <li className="program-card">
      <div className="program-head banner">
        <div>
          <h3>
            <button type="button" onClick={onOpen}>{program.title}</button>
          </h3>
          <p>{showDate(program.startDate)} to {showDate(program.endDate)}</p>
        </div>
        <span className={`tag${PHASE_TONE[phase]}`}>{phase}</span>
      </div>
      <ul className="role-strip" aria-label="Tribes">
        {ROLES.map((id) => {
          const tribe = program.tribes.find((t) => t.roleId === id)
          return (
            <li key={id} className={`${id}${tribe ? '' : ' vacant'}`}>
              <img src={roleAvatar(id)} alt="" width="56" height="56" />
              <span>
                <b>{roleName(id)}</b>
                {!tribe ? 'No tribe' : tribe.shortlistedAt ? 'Shortlisted' : tribe.signupOpen ? 'Open' : 'Hidden'}
              </span>
            </li>
          )
        })}
      </ul>
      {(program.waiting > 0 || toReview > 0) && (
        <p className="todo">
          {program.waiting > 0 && <span>{plural(program.waiting, 'application')} waiting</span>}
          {toReview > 0 && <span>{plural(toReview, 'goal')} to review</span>}
        </p>
      )}
    </li>
  )
}

function ProgramList({ data, canCreate, onProgram, onTribe, onSaved }) {
  const [creating, setCreating] = useState(false)
  return (
    <>
      {creating ? (
        <>
          <h2>New program</h2>
          <ProgramForm previous={data.programs[0]} onSaved={onSaved} onClose={() => setCreating(false)} />
        </>
      ) : canCreate && (
        <div>
          <button type="button" className="btn dark" onClick={() => setCreating(true)}>New program</button>
        </div>
      )}
      {!data.programs.length && !creating && (
        <div className="empty">
          <strong>No programs yet</strong>
          <p>{canCreate ? 'Create one with its title and dates, then add a tribe for each role.' : 'A superadmin can create one.'}</p>
        </div>
      )}
      <ul className="tribe-list">
        {data.programs.map((p) => <ProgramCard key={p.id} program={p} onOpen={() => onProgram(p.id)} />)}
      </ul>
      {data.loose.length > 0 && (
        <>
          <h3>Tribes without a program</h3>
          <p className="muted">Made before programs existed. They keep working. Open a program to move one in.</p>
          <ul className="tribe-list">
            {data.loose.map((t) => (
              <li key={t.id} className="tribe-card">
                <div>
                  <h3>{roleName(t.roleId)} tribe</h3>
                  <p>Starts {showDate(t.startDate)}</p>
                  <p className="muted">{t.approvedCount} of {t.seats} seats filled</p>
                </div>
                <span className={`tag${t.signupOpen ? ' mint' : ''}`}>{stateOf(t)}</span>
                <div className="row">
                  <button type="button" className="btn sm" aria-label={`Open ${roleName(t.roleId)} tribe`} onClick={() => onTribe(t)}>Open tribe</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

export default function ProgramAdmin({ canCreate }) {
  const [data, setData] = useState(null)
  const [colleges, setColleges] = useState({})
  const [programId, setProgramId] = useState('')
  const [open, setOpen] = useState(null)
  const [error, setError] = useState('')

  const load = () =>
    listPrograms()
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  useEffect(() => {
    load()
    // Names only decorate the applications list, so a failure leaves the stored id.
    listColleges()
      .then((d) => setColleges(Object.fromEntries(d.colleges.map((c) => [c.id, c.name]))))
      .catch(() => {})
  }, [])
  // Each screen starts at its top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [programId, open])

  async function saved(program) {
    await load()
    setProgramId(program.id)
  }

  const program = data?.programs.find((p) => p.id === programId)
  const openTribe = (tribe, view = 'setup') => setOpen({ tribe, view })

  return (
    // `inside` lets the page header step aside once a program or tribe has its own.
    <section className={`program-admin stack${program || open ? ' inside' : ''}`}>
      {error && (
        <div className="flash err" role="alert">
          <div>{error}</div>
          <button type="button" className="btn sm" onClick={load}>Try again</button>
        </div>
      )}
      {!data && !error && <p className="muted" aria-busy="true">Loading programs…</p>}
      {open ? (
        <TribeEditor
          key={open.tribe.id || `${open.tribe.programId}-${open.tribe.roleId}`}
          tribe={open.tribe}
          initialView={open.view}
          onBack={() => setOpen(null)}
          onChanged={load}
        />
      ) : program ? (
        <ProgramPage
          key={program.id}
          program={program}
          data={data}
          colleges={colleges}
          onOpen={openTribe}
          onSaved={saved}
          onBack={() => setProgramId('')}
        />
      ) : (
        data && <ProgramList data={data} canCreate={canCreate} onProgram={setProgramId} onTribe={openTribe} onSaved={saved} />
      )}
    </section>
  )
}
