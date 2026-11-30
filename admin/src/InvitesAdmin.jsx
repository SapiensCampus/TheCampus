import { useState } from 'react'
import { createInvite, listInvites, updateInvite } from './api'
import { Pager, Stat, Window, useAction, useData, usePage } from './ui'

const BLANK = { code: '', label: '', maxLimit: 50 }
const used = (i) => i.consumption || 0
const full = (i) => used(i) >= i.maxLimit
const status = (i) => (i.active === false ? 'Off' : full(i) ? 'Used up' : 'On')

/**
 * Every invite code. Campus codes are made here by a superadmin; student codes are each student's own link for
 * friends (5 by default). Any admin can change a limit or switch a student code; campus codes switch for superadmins.
 */
export default function InvitesAdmin({ isSuper }) {
  const { busy, flash, run, setError } = useAction()
  const [data, , reload] = useData(listInvites, setError)
  const [form, setForm] = useState(BLANK)
  const [view, setView] = useState('campus')
  const [query, setQuery] = useState('')
  const all = data?.invites || []
  const campus = all.filter((i) => !i.ownerUid)
  const students = all
    .filter((i) => i.ownerUid)
    .sort((a, b) => used(b) - used(a) || String(b.createdAt).localeCompare(String(a.createdAt)))
  const q = query.trim().toLowerCase()
  const shown = view === 'campus'
    ? campus
    : students.filter((i) => !q || [i.ownerName, i.ownerEmail, i.code].some((v) => String(v).toLowerCase().includes(q)))
  const { rows, pager, reset } = usePage(shown)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const change = (action, done) =>
    run(async () => {
      await action()
      await reload()
    }, done)

  function create(e) {
    e.preventDefault()
    change(async () => {
      await createInvite({ ...form, maxLimit: Number(form.maxLimit) })
      setForm(BLANK)
    }, 'Invite code created')
  }

  const save = (invite, patch, done) => change(() => updateInvite(invite.code, { ...invite, ...patch }), done)

  return (
    <>
      {flash}
      <div className="stats">
        <Stat label="Campus codes" value={campus.filter((i) => i.active !== false).length} note={`active of ${campus.length}`} />
        <Stat label="Joined by campus code" value={campus.reduce((n, i) => n + used(i), 0)} note="signups" tone="sky" />
        <Stat label="Students sharing" value={students.length} note="have a friend link" />
        <Stat label="Joined by a friend" value={students.reduce((n, i) => n + used(i), 0)} note="signups" tone="mint" />
      </div>

      <div className="mode-tabs" role="group" aria-label="Invite codes">
        {[['campus', `Campus codes ${campus.length}`], ['students', `Student codes ${students.length}`]].map(([id, label]) => (
          <button key={id} type="button" className={`btn sm${view === id ? ' dark' : ''}`} aria-pressed={view === id} onClick={() => { setView(id); reset() }}>
            {label}
          </button>
        ))}
      </div>

      {view === 'campus' && isSuper && (
        <Window title="Create campus code">
          <form className="stack" onSubmit={create}>
            <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
              <label>
                <span>Code</span>
                <input required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="CAMPUS26" />
              </label>
              <label>
                <span>Label</span>
                <input value={form.label} onChange={set('label')} placeholder="Batch / college" />
              </label>
              <label>
                <span>Max limit</span>
                <input type="number" min={1} required value={form.maxLimit} onChange={set('maxLimit')} />
              </label>
            </div>
            <button type="submit" className="btn dark sm" disabled={busy}>
              {busy ? 'Saving…' : 'Create code'}
            </button>
          </form>
        </Window>
      )}

      <Window
        title={view === 'campus' ? `Campus codes · ${campus.length}` : `Student codes · ${students.length}`}
        actions={<button type="button" className="btn sm ghost" onClick={reload}>Refresh</button>}
      >
        {view === 'students' && (
          <label className="stack" style={{ marginBottom: 12 }}>
            <span>Find a student or code</span>
            <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); reset() }} placeholder="Name, email or code" />
          </label>
        )}
        {!shown.length ? (
          <p className="muted">
            {view === 'campus'
              ? 'No campus codes yet.'
              : q
                ? 'No student code matches.'
                : 'No student has a friend link yet. It is made the first time a student opens their home page.'}
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{view === 'campus' ? 'Code' : 'Student'}</th>
                  <th>{view === 'campus' ? 'Label' : 'Code'}</th>
                  <th>Joined</th>
                  <th>Limit</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((invite) => (
                  <tr key={invite.code}>
                    {view === 'campus' ? (
                      <>
                        <td><strong>{invite.code}</strong></td>
                        <td>{invite.label || '—'}</td>
                      </>
                    ) : (
                      <>
                        <td>
                          <strong>{invite.ownerName || '—'}</strong>
                          <div className="muted">{invite.ownerEmail}</div>
                        </td>
                        <td className="mono">{invite.code}</td>
                      </>
                    )}
                    <td>{used(invite)}</td>
                    <td>
                      <input
                        key={invite.maxLimit}
                        type="number"
                        min={1}
                        defaultValue={invite.maxLimit}
                        style={{ width: 88 }}
                        aria-label={`Limit for ${invite.code}`}
                        onBlur={(e) => {
                          const maxLimit = Number(e.target.value)
                          if (maxLimit && maxLimit !== invite.maxLimit) save(invite, { maxLimit }, `Updated limit for ${invite.code}`)
                        }}
                      />
                    </td>
                    <td>{status(invite)}</td>
                    <td>
                      {(isSuper || invite.ownerUid) && (
                        <button
                          type="button"
                          className="btn sm ghost"
                          disabled={busy}
                          onClick={() => save(invite, { active: invite.active === false }, `${invite.code} switched ${invite.active === false ? 'on' : 'off'}`)}
                        >
                          {invite.active === false ? 'Switch on' : 'Switch off'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {shown.length > 0 && <Pager {...pager} busy={busy} />}
      </Window>
    </>
  )
}
