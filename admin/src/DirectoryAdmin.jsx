import { useState } from 'react'
import { approveCollege, createCollege, createDepartment, deleteCollege, listCollegeStudents, listColleges, updateCollege, updateDepartment } from './api'
import { Pager, Stat, Window, useAction, useData, usePage } from './ui'

/** One list of names: add an entry, switch it off and on, or correct a student-typed one. */
function Directory({ title, noun, placeholder, items, busy, onAdd, onToggle, onApprove, onDelete }) {
  const [name, setName] = useState('')
  const [edit, setEdit] = useState(null) // { id, name } of the row being corrected
  const { rows, pager } = usePage(items)

  async function submit(e) {
    e.preventDefault()
    if (await onAdd(name)) setName('')
  }

  async function save(e) {
    e.preventDefault()
    if (await onApprove(edit.id, edit.name)) setEdit(null)
  }

  return (
    <>
      <Window title={`Add ${noun}`}>
        <form className="stack" onSubmit={submit}>
          <label>
            <span>{title.slice(0, -1)} name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} />
          </label>
          <button type="submit" className="btn dark sm" disabled={busy}>
            {busy ? 'Saving…' : `Add ${noun}`}
          </button>
        </form>
      </Window>

      <Window title={`${title} · ${items.length}`}>
        {!items.length ? (
          <p className="muted">No {title.toLowerCase()} yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {edit?.id === item.id ? (
                        <form id="correct-name" className="field" onSubmit={save}>
                          <input
                            autoFocus
                            required
                            aria-label={`Correct name for ${item.name}`}
                            list="listed-names"
                            value={edit.name}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                          />
                        </form>
                      ) : (
                        <strong>{item.name}</strong>
                      )}
                    </td>
                    <td>{item.pending ? 'Typed by a student, hidden' : item.active === false ? 'Inactive' : 'Active'}</td>
                    <td>
                      <div className="row-actions">
                        {edit?.id === item.id ? (
                          <>
                            <button type="submit" form="correct-name" className="btn sm dark" disabled={busy}>
                              Save
                            </button>
                            <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setEdit(null)}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className={`btn sm ${item.pending ? 'dark' : 'ghost'}`} disabled={busy} onClick={() => onToggle(item)}>
                              {item.pending ? 'Add to list' : item.active === false ? 'Reactivate' : 'Deactivate'}
                            </button>
                            {item.pending && onApprove && (
                              <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setEdit({ id: item.id, name: item.name })}>
                                Edit
                              </button>
                            )}
                            {item.pending && onDelete && (
                              <button type="button" className="btn sm ghost" disabled={busy} onClick={() => onDelete(item)}>
                                Delete
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <datalist id="listed-names">
              {items.filter((i) => i.active && !i.pending).map((i) => (
                <option key={i.id} value={i.name} />
              ))}
            </datalist>
          </div>
        )}
        {items.length > 0 && <Pager {...pager} busy={busy} />}
      </Window>
    </>
  )
}

const LISTS = [
  { key: 'colleges', title: 'Colleges', noun: 'college', placeholder: 'e.g. Anna University', create: createCollege, update: updateCollege, approve: approveCollege },
  { key: 'departments', title: 'Departments', noun: 'department', placeholder: 'e.g. Computer Science', create: createDepartment, update: updateDepartment },
]

/** Names everyone who goes with the college, so the confirm is about real accounts. */
function confirmDelete(college, students) {
  const who = students.map((s) => `• ${s.name || 'No name'} (${s.email || s.uid})`).slice(0, 15)
  if (students.length > who.length) who.push(`…and ${students.length - who.length} more`)
  return window.confirm(
    students.length
      ? `Delete "${college.name}" AND ${students.length} user account(s)?\n\n${who.join('\n')}\n\nTheir sign-in, profile, applications, nominations, votes, invite code and uploaded files are deleted too. This cannot be undone.`
      : `Delete "${college.name}"? No student is under it. This cannot be undone.`
  )
}

export default function DirectoryAdmin({ canDelete }) {
  const { busy, flash, run, setError } = useAction()
  const [data, , reload] = useData(listColleges, setError)

  const change = (action, done) =>
    run(async () => {
      await action()
      await reload()
    }, done)

  async function removeCollege(college) {
    let students
    if (!(await run(async () => ({ students } = await listCollegeStudents(college.id))))) return
    if (confirmDelete(college, students)) {
      await change(() => deleteCollege(college.id, students.length), `Deleted ${college.name}`)
    }
  }

  return (
    <>
      {flash}
      <div className="stats">
        <Stat label="Colleges" value={data?.colleges.length || 0} note="in directory" />
        <Stat label="To review" value={data?.colleges.filter((c) => c.pending).length || 0} note="typed by students" tone="mint" />
        <Stat label="Departments" value={data?.departments.length || 0} note="shared list" tone="mint" />
      </div>
      {LISTS.map(({ key, create, update, approve, ...list }) => (
        <Directory
          key={key}
          {...list}
          // Student-typed colleges wait at the top for review.
          items={[...(data?.[key] || [])].sort((a, b) => b.pending - a.pending)}
          busy={busy}
          onDelete={key === 'colleges' && canDelete ? removeCollege : undefined}
          onAdd={(name) => change(() => create({ name }), `${list.title.slice(0, -1)} created`)}
          onApprove={approve && ((id, name) => change(() => approve(id, name), 'College saved'))}
          onToggle={(item) =>
            change(() => update(item.id, { ...item, active: item.active === false }), `Updated ${item.name}`)
          }
        />
      ))}
    </>
  )
}
