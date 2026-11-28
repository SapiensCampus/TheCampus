import { useEffect, useState } from 'react'
import { addTribe, decideApplication, listProgramApplications, listPrograms, saveProgram } from './api'
import { addDays, roleName, showDate, weekReady } from './dates'
import TribeEditor from './TribeEditor'
import { UserDetail } from './UsersAdmin'
import { ApplicationCard, Empty, Problem } from './TribeStudents'
import { useStudents } from './useStudents'

const ROLES = ['builders', 'hackers', 'creators', 'connectors', 'leaders', 'planners']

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

const summary = (t) =>
  `${t.approvedCount} of ${t.seats} seats filled. ${t.weeks.filter(weekReady).length} of 4 weeks ready.`
const status = (t) => (t.shortlistedAt ? 'Shortlisted' : t.signupOpen ? 'Open to students' : 'Hidden')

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
      <p className="muted">Students can apply up to the start date.</p>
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

const STATUSES = ['applied', 'approved', 'declined']

/** How many applied for each role. Choosing a role filters the list below. */
function ApplicationCounts({ program, rows, role, onRole }) {
  const line = (id, label, mine, seats) => (
    <tr key={id || 'all'}>
      <td>
        <button type="button" className={`btn sm${role === id ? ' dark' : ''}`} aria-pressed={role === id} onClick={() => onRole(id)}>
          {label}
        </button>
      </td>
      <td><strong>{mine.length}</strong></td>
      {STATUSES.map((status) => <td key={status}>{mine.filter((r) => r.status === status).length}</td>)}
      <td>{seats}</td>
    </tr>
  )
  return (
    <div className="table-wrap">
      <table className="role-counts">
        <thead>
          <tr>
            <th>Role</th>
            <th>Applied</th>
            <th>Waiting</th>
            <th>Approved</th>
            <th>Declined</th>
            <th>Seats filled</th>
          </tr>
        </thead>
        <tbody>
          {line('', 'All roles', rows, '')}
          {ROLES.map((id) => {
            const tribe = program.tribes.find((t) => t.roleId === id)
            return line(
              id,
              roleName(id),
              rows.filter((r) => r.roleId === id),
              tribe ? `${tribe.approvedCount} of ${tribe.seats}` : 'No tribe yet'
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Everyone who applied to this program. Approval works before the role has a tribe. */
function ProgramApplications({ program, students, onChanged }) {
  const { data, busy, run, load } = students
  const [role, setRole] = useState('')
  const [profile, setProfile] = useState('')
  const rows = data?.applications || []
  // Waiting applications first.
  const shown = rows
    .filter((r) => !role || r.roleId === role)
    .sort((a, b) => (b.status === 'applied') - (a.status === 'applied'))

  async function decide(row, decision) {
    if (row.status === 'approved' && !window.confirm(`Remove ${row.name || row.email} from this program?`)) return
    if (!(await run(() => decideApplication(row.tribeId, row.uid, decision)))) return
    await load()
    await onChanged()
  }

  return (
    <>
      <Problem students={students} />
      {data && !rows.length && <Empty title="No applications yet">Students can apply as soon as the program exists, up to its start date.</Empty>}
      {rows.length > 0 && (
        <>
          <ApplicationCounts program={program} rows={rows} role={role} onRole={setRole} />
          <h3 role="status">{role ? roleName(role) : 'All'} applications ({shown.length})</h3>
        </>
      )}
      {rows.length > 0 && !shown.length && <p className="muted">No one has applied for this role yet.</p>}
      <ul className="tribe-list">
        {shown.map((r) => {
          const tribe = program.tribes.find((t) => t.id === r.tribeId)
          return (
            <ApplicationCard
              key={`${r.tribeId}-${r.uid}`}
              row={r}
              role={roleName(r.roleId)}
              closed={Boolean(tribe?.shortlistedAt)}
              busy={busy}
              onDecide={decide}
              onView={setProfile}
            />
          )
        })}
      </ul>
      {profile && <UserDetail uid={profile} onClose={() => setProfile('')} />}
    </>
  )
}

/** One row per role: the tribe in this program, or ways to add it. */
function ProgramPage({ program, data, tab, onTab, onOpen, onSaved, onBack }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const students = useStudents(program.id, listProgramApplications)
  const count = (roleId, status) =>
    (students.data?.applications || []).filter((a) => a.roleId === roleId && a.status === status).length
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
      <div className="mode-tabs" role="group" aria-label="Program">
        {[
          ['applications', `Applications${students.data ? ` (${students.data.applications.length})` : ''}`],
          ['tribes', 'Tribes'],
          ['details', 'Title and dates'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={`btn sm${tab === id ? ' dark' : ''}`} aria-pressed={tab === id} onClick={() => onTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'details' && <ProgramForm key={program.id} program={program} onSaved={onSaved} />}
      {tab === 'applications' && (
        <ProgramApplications program={program} students={students} onChanged={() => onSaved(program)} />
      )}
      {error && <p className="flash err" role="alert">{error}</p>}
      {tab === 'tribes' && <ul className="tribe-list">
        {ROLES.map((roleId) => {
          const tribe = program.tribes.find((t) => t.roleId === roleId)
          const source = earlier.filter((t) => t.roleId === roleId).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
          const loose = data.loose.filter((t) => t.roleId === roleId)
          const name = `${roleName(roleId)} tribe`
          const approved = count(roleId, 'approved')
          const waiting = count(roleId, 'applied')
          return (
            <li key={roleId} className="tribe-card">
              <div>
                <h3>{name}</h3>
                <p className="muted">{tribe ? summary(tribe) : `Not added yet. ${approved} approved, ${waiting} waiting.`}</p>
              </div>
              {tribe && <span className={`tag${tribe.signupOpen ? ' mint' : ''}`}>{status(tribe)}</span>}
              <div className="row">
                {tribe ? (
                  <button type="button" className="btn sm dark" aria-label={`Open ${name}`} onClick={() => onOpen(tribe)}>Open</button>
                ) : (
                  <>
                    <button type="button" className="btn sm dark" aria-label={`Add ${name}`} onClick={() => onOpen(blankTribe(program, roleId, approved))}>Add tribe</button>
                    {source && (
                      <button type="button" className="btn sm" onClick={() => onOpen(copyOf(program, source, approved))}>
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
      </ul>}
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
              {p.tribes.filter((t) => t.signupOpen).length} tribes open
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
  const [tab, setTab] = useState('applications')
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
        <ProgramPage
          program={program}
          data={data}
          tab={tab}
          onTab={setTab}
          onOpen={setTribe}
          onSaved={saved}
          onBack={() => setProgramId('')}
        />
      ) : (
        data && (
          <ProgramList
            data={data}
            onProgram={(id) => {
              setTab('applications')
              setProgramId(id)
            }}
            onTribe={setTribe}
            onSaved={saved}
          />
        )
      )}
    </section>
  )
}
