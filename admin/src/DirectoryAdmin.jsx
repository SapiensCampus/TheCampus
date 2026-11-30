import { useState } from 'react'
import { createCollege, createDepartment, listColleges, updateCollege, updateDepartment } from './api'
import { Pager, Stat, Window, useAction, useData, usePage } from './ui'

/** One list of names: add an entry, or switch it off and on. */
function Directory({ title, noun, placeholder, items, busy, onAdd, onToggle }) {
  const [name, setName] = useState('')
  const { rows, pager } = usePage(items)

  async function submit(e) {
    e.preventDefault()
    if (await onAdd(name)) setName('')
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
                    <td><strong>{item.name}</strong></td>
                    <td>{item.pending ? 'Typed by a student, hidden' : item.active === false ? 'Inactive' : 'Active'}</td>
                    <td>
                      <button type="button" className={`btn sm ${item.pending ? 'dark' : 'ghost'}`} disabled={busy} onClick={() => onToggle(item)}>
                        {item.pending ? 'Add to list' : item.active === false ? 'Reactivate' : 'Deactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {items.length > 0 && <Pager {...pager} busy={busy} />}
      </Window>
    </>
  )
}

const LISTS = [
  { key: 'colleges', title: 'Colleges', noun: 'college', placeholder: 'e.g. Anna University', create: createCollege, update: updateCollege },
  { key: 'departments', title: 'Departments', noun: 'department', placeholder: 'e.g. Computer Science', create: createDepartment, update: updateDepartment },
]

export default function DirectoryAdmin() {
  const { busy, flash, run, setError } = useAction()
  const [data, , reload] = useData(listColleges, setError)

  const change = (action, done) =>
    run(async () => {
      await action()
      await reload()
    }, done)

  return (
    <>
      {flash}
      <div className="stats">
        <Stat label="Colleges" value={data?.colleges.length || 0} note="in directory" />
        <Stat label="To review" value={data?.colleges.filter((c) => c.pending).length || 0} note="typed by students" tone="mint" />
        <Stat label="Departments" value={data?.departments.length || 0} note="shared list" tone="mint" />
      </div>
      {LISTS.map(({ key, create, update, ...list }) => (
        <Directory
          key={key}
          {...list}
          // Student-typed colleges wait at the top for review.
          items={[...(data?.[key] || [])].sort((a, b) => b.pending - a.pending)}
          busy={busy}
          onAdd={(name) => change(() => create({ name }), `${list.title.slice(0, -1)} created`)}
          onToggle={(item) =>
            change(() => update(item.id, { ...item, active: item.active === false }), `Updated ${item.name}`)
          }
        />
      ))}
    </>
  )
}
