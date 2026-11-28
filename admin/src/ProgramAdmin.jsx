import { useEffect, useState } from 'react'
import { addTribe, listPrograms, saveProgram } from './api'
import { addDays, roleName, showDate, weekReady } from './dates'
import TribeEditor from './TribeEditor'

const ROLES = ['builders', 'hackers', 'creators', 'connectors', 'leaders', 'planners']

const emptyWeek = () => ({ goal: '', passCriteria: '', items: [] })
const blankTribe = (program, roleId) => ({
  id: '',
  programId: program.id,
  programTitle: program.title,
  roleId,
  startDate: program.startDate,
  endDate: program.endDate,
  week2Deadline: addDays(program.startDate, 11),
  seats: 0,
  signupOpen: false,
  approvedCount: 0,
  mentors: [],
  weeks: [emptyWeek(), emptyWeek(), emptyWeek(), emptyWeek()],
})

/** A new draft in `program` with an earlier tribe's mentors and weekly content. */
const copyOf = (program, source) => ({
  ...blankTribe(program, source.roleId),
  seats: source.seats,
  mentors: structuredClone(source.mentors),
  weeks: structuredClone(source.weeks),
})

const summary = (t) =>
  `${t.approvedCount} of ${t.seats} seats filled. ${t.weeks.filter(weekReady).length} of 4 weeks ready.`
const status = (t) => (t.shortlistedAt ? 'Shortlisted' : t.signupOpen ? 'Signup open' : 'Signup closed')

/** Title and dates. The end date follows four weeks after the start until you choose another. */
function ProgramForm({ program, onSaved }) {
  const [title, setTitle] = useState(program?.title || '')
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
      const res = await saveProgram(program?.id || '', { title, startDate, endDate })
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
        <input maxLength={80} value={title} onChange={(e) => { setTitle(e.target.value); setMessage('') }} placeholder="January 2027 mentorship" />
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
      {error && <p className="flash err" role="alert">{error}</p>}
      {message && <p className="flash ok" role="status">{message}</p>}
      <div>
        <button type="submit" className="btn dark" disabled={busy}>
          {busy ? 'Saving…' : program ? 'Save program' : 'Create program'}
        </button>
      </div>
    </form>
  )
}

/** One row per role: the tribe in this program, or ways to add it. */
function ProgramPage({ program, data, onOpen, onSaved, onBack }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const earlier = [...data.programs.filter((p) => p.id !== program.id).flatMap((p) => p.tribes), ...data.loose]

  async function move(tribe) {
    const from = showDate(tribe.startDate)
    if (!window.confirm(`Move the ${roleName(tribe.roleId)} tribe that starts ${from} into ${program.title}? It takes this program’s dates. Its students stay.`)) return
    setBusy(true)
    setError('')
    try {
      await addTribe(program.id, { adopt: tribe.id })
      await onSaved(program)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="row">
        <button type="button" className="btn sm" onClick={onBack}>← All programs</button>
        <h2>{program.title}</h2>
      </div>
      <ProgramForm key={program.id} program={program} onSaved={onSaved} />
      <h3>Tribes</h3>
      {error && <p className="flash err" role="alert">{error}</p>}
      <ul className="tribe-list">
        {ROLES.map((roleId) => {
          const tribe = program.tribes.find((t) => t.roleId === roleId)
          const source = earlier.filter((t) => t.roleId === roleId).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
          const loose = data.loose.filter((t) => t.roleId === roleId)
          const name = `${roleName(roleId)} tribe`
          return (
            <li key={roleId} className="tribe-card">
              <div>
                <h3>{name}</h3>
                <p className="muted">{tribe ? summary(tribe) : 'Not added yet.'}</p>
              </div>
              {tribe && <span className={`tag${tribe.signupOpen ? ' mint' : ''}`}>{status(tribe)}</span>}
              <div className="row">
                {tribe ? (
                  <button type="button" className="btn sm dark" aria-label={`Open ${name}`} onClick={() => onOpen(tribe)}>Open</button>
                ) : (
                  <>
                    <button type="button" className="btn sm dark" aria-label={`Add ${name}`} onClick={() => onOpen(blankTribe(program, roleId))}>Add tribe</button>
                    {source && (
                      <button type="button" className="btn sm" onClick={() => onOpen(copyOf(program, source))}>
                        Copy {source.programTitle || `tribe from ${showDate(source.startDate)}`}
                      </button>
                    )}
                    {loose.map((t) => (
                      <button key={t.id} type="button" className="btn sm" disabled={busy} onClick={() => move(t)}>
                        Move tribe from {showDate(t.startDate)} here
                      </button>
                    ))}
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function ProgramList({ data, onProgram, onTribe, onSaved }) {
  const [creating, setCreating] = useState(false)
  return (
    <>
      {creating ? (
        <>
          <h2>New program</h2>
          <ProgramForm onSaved={onSaved} />
          <div>
            <button type="button" className="btn sm" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </>
      ) : (
        <div>
          <button type="button" className="btn dark" onClick={() => setCreating(true)}>New program</button>
        </div>
      )}
      {!data.programs.length && !creating && (
        <div className="empty">
          <strong>No programs yet</strong>
          <p>Create one with its title and dates, then add a tribe for each role.</p>
        </div>
      )}
      <ul className="tribe-list">
        {data.programs.map((p) => (
          <li key={p.id} className="tribe-card">
            <div>
              <h3>{p.title}</h3>
              <p>{showDate(p.startDate)} to {showDate(p.endDate)}</p>
              <p className="muted">
                {p.tribes.length ? `Tribes: ${p.tribes.map((t) => roleName(t.roleId)).join(', ')}` : 'No tribes yet.'}
              </p>
            </div>
            <span className={`tag${p.tribes.some((t) => t.signupOpen) ? ' mint' : ''}`}>
              {p.tribes.filter((t) => t.signupOpen).length} open
            </span>
            <div className="row">
              <button type="button" className="btn sm dark" aria-label={`Open ${p.title}`} onClick={() => onProgram(p.id)}>Open</button>
            </div>
          </li>
        ))}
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
                  <p className="muted">{summary(t)}</p>
                </div>
                <span className={`tag${t.signupOpen ? ' mint' : ''}`}>{status(t)}</span>
                <div className="row">
                  <button type="button" className="btn sm" onClick={() => onTribe(t)}>Open</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

export default function ProgramAdmin() {
  const [data, setData] = useState(null)
  const [programId, setProgramId] = useState('')
  const [tribe, setTribe] = useState(null)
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
  }, [])

  async function saved(program) {
    await load()
    setProgramId(program.id)
  }

  const program = data?.programs.find((p) => p.id === programId)

  return (
    <section className="program-admin stack">
      {error && (
        <div className="flash err" role="alert">
          <div>{error}</div>
          <button type="button" className="btn sm" onClick={load}>Try again</button>
        </div>
      )}
      {!data && !error && <p className="muted" aria-busy="true">Loading programs…</p>}
      {tribe ? (
        <TribeEditor key={tribe.id || `${tribe.programId}-${tribe.roleId}`} tribe={tribe} onBack={() => setTribe(null)} onChanged={load} />
      ) : program ? (
        <ProgramPage program={program} data={data} onOpen={setTribe} onSaved={saved} onBack={() => setProgramId('')} />
      ) : (
        data && <ProgramList data={data} onProgram={setProgramId} onTribe={setTribe} onSaved={saved} />
      )}
    </section>
  )
}
