import { useEffect, useRef, useState } from 'react'
import { getVoting, removeNominee, saveNominee, saveNominees, saveVotingWindow } from './api'
import { CATEGORIES, linkedinUrl, readNominees, standings } from './nominees'
import { Stat, Window, useAction, useData } from './ui'

/** A saved time as the value of a datetime-local box, in this computer's time zone. */
function localValue(iso) {
  const d = new Date(iso)
  return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const BLANK = { roleId: 'builders', name: '', linkedin: '', img: '', about: '' }

/** Adds one nominee, or edits `n`. Resets when its `key` changes. */
function NomineeForm({ n, busy, onSave, onClose }) {
  const [form, setForm] = useState({ ...BLANK, ...n })
  const box = useRef(null)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  useEffect(() => {
    box.current.scrollIntoView({ block: 'center' })
    box.current.querySelector('select').focus({ preventScroll: true })
  }, [])

  function submit(e) {
    e.preventDefault()
    const { roleId, name, img, about } = form
    onSave({ roleId, name, linkedin: linkedinUrl(form.linkedin.trim()), img, about })
  }

  return (
    <form className="stack" ref={box} onSubmit={submit}>
      <label>
        <span>Category</span>
        <select value={form.roleId} onChange={set('roleId')}>
          {Object.entries(CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label><span>Name</span><input required maxLength={80} value={form.name} onChange={set('name')} /></label>
      <label><span>LinkedIn link or ID</span><input required maxLength={500} value={form.linkedin} onChange={set('linkedin')} /></label>
      <label><span>Image link (optional)</span><input maxLength={500} value={form.img} onChange={set('img')} /></label>
      <label><span>About (optional)</span><input maxLength={160} value={form.about} onChange={set('about')} /></label>
      <p className="muted">Make the same change in your sheet. Pasting the sheet again replaces what you type here.</p>
      <div className="row-actions">
        <button type="submit" className="btn dark sm" disabled={busy}>{busy ? 'Saving…' : n ? 'Save changes' : 'Add nominee'}</button>
        <button type="button" className="btn ghost sm" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  )
}

/** One category's leader: picture, name, and their share of that category's votes. */
function Leading({ label, votes, leaders }) {
  const [first] = leaders
  const tie = leaders.length > 1
  return (
    <li className={`leading${first ? '' : ' is-none'}`}>
      <div className="leading-pic" aria-hidden="true">
        <span>{first ? first.name[0].toUpperCase() : '–'}</span>
        {first?.img && !tie && <img key={first.img} src={first.img} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true }} />}
      </div>
      <div className="leading-body">
        <span className="mono">{label}{tie && ` · ${leaders.length}-way tie`}</span>
        <strong>{first ? leaders.map((n) => n.name).join(', ') : 'No votes yet'}</strong>
        {first && (
          <>
            <progress max={votes} value={first.votes} aria-label={`Share of ${label} votes`} />
            <span className="muted">{first.votes} of {votes} vote{votes === 1 ? '' : 's'}{tie ? ' each' : ''}</span>
          </>
        )}
      </div>
    </li>
  )
}

/** One category's votes as bars. Every chart shares `max`, so lengths compare across categories. */
function VoteChart({ label, nominees, max }) {
  return (
    <figure className="vote-chart">
      <figcaption>{label}</figcaption>
      {!nominees.length ? (
        <p className="muted">No nominees</p>
      ) : (
        <ul>
          {nominees.map((n) => (
            <li key={n.id} title={`${n.name}: ${n.votes} vote${n.votes === 1 ? '' : 's'}`}>
              <span className="vote-name">{n.name}</span>
              <span className="vote-track" aria-hidden="true">
                <i style={{ width: `${(n.votes / max) * 100}%` }} />
              </span>
              <strong>{n.votes}</strong>
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}

/** Sapiens Awards voting: when it runs, who is on the ballot, and the count. Students never see the count. */
export default function VotingAdmin() {
  const { busy: saving, flash, run, setError } = useAction()
  const row = useAction() // the nominee table is far down the page, so its messages show beside it
  const busy = saving || row.busy
  const [data, , reload] = useData(getVoting, setError)
  const [times, setTimes] = useState(null)
  const [pasted, setPasted] = useState('')
  const [editing, setEditing] = useState(null) // a nominee, or {} to add one
  const { nominees, problems } = pasted.trim() ? readNominees(pasted) : { nominees: [], problems: [] }
  const opens = times?.opens ?? (data ? localValue(data.opensAt) : '')
  const closes = times?.closes ?? (data ? localValue(data.closesAt) : '')
  const live = data?.nominees || []
  const most = Math.max(1, ...live.filter((n) => n.active).map((n) => n.votes))

  async function saveTimes(e) {
    e.preventDefault()
    const body = { opensAt: new Date(opens).toISOString(), closesAt: new Date(closes).toISOString() }
    if (await run(() => saveVotingWindow(body), 'Voting times saved')) {
      setTimes(null)
      reload()
    }
  }

  async function publish() {
    const done = ({ saved, hidden }) => `${saved} nominees on the ballot${hidden ? `, ${hidden} taken off` : ''}`
    if (await run(() => saveNominees(nominees), done)) {
      setPasted('')
      reload()
    }
  }

  function openForm(n) {
    row.setError('')
    row.setMessage('')
    setEditing(n)
  }

  async function save(id, body, done) {
    if (await row.run(() => saveNominee(id, body), done)) {
      setEditing(null)
      reload()
    }
  }

  async function takeOff(n) {
    const votes = n.votes ? ` Their ${n.votes} vote${n.votes === 1 ? '' : 's'} will be kept, but those students can’t vote again in this category.` : ''
    if (!window.confirm(`Take ${n.name} off the ballot?${votes} You can add them back later.`)) return
    if (await row.run(() => removeNominee(n.id), `${n.name} is off the ballot`)) {
      setEditing(null)
      reload()
    }
  }

  return (
    <>
      {flash}
      <div className="stats">
        <Stat label="Votes" value={data?.total ?? '…'} note="one per student per category" tone="mint" />
        <Stat label="Nominees" value={live.filter((n) => n.active).length} note="on the ballot" tone="sky" />
      </div>

      <Window title="Who’s winning" actions={<button type="button" className="btn sm" disabled={!data} onClick={reload}>Refresh</button>}>
        <ul className="leading-grid">
          {standings(live).map((row) => <Leading key={row.id} {...row} />)}
        </ul>
      </Window>

      <Window title="Votes by category">
        <div className="vote-charts">
          {Object.entries(CATEGORIES).map(([id, label]) => (
            <VoteChart
              key={id}
              label={label}
              max={most}
              nominees={live.filter((n) => n.roleId === id && n.active).sort((a, b) => b.votes - a.votes)}
            />
          ))}
        </div>
      </Window>

      <Window title="Voting times">
        <form className="stack" onSubmit={saveTimes}>
          <label>
            <span>Opens</span>
            <input type="datetime-local" required value={opens} disabled={!data} onChange={(e) => setTimes({ opens: e.target.value, closes })} />
          </label>
          <label>
            <span>Closes</span>
            <input type="datetime-local" required value={closes} disabled={!data} onChange={(e) => setTimes({ opens, closes: e.target.value })} />
          </label>
          <p className="muted">In this computer’s time zone. The home page banner can take about two minutes to catch up.</p>
          <button type="submit" className="btn dark sm" disabled={busy || !times}>Save times</button>
        </form>
      </Window>

      <Window title="Nominees from the sheet">
        <div className="stack">
          <label>
            <span>Paste the rows, with the heading row</span>
            <textarea
              rows={6}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder={'Category\tName\tLinkedIn\tAbout\tImage'}
            />
          </label>
          <p className="muted">
            Columns: Category, Name, LinkedIn (link or ID), and optionally About and Image. Paste the whole sheet each time: anyone missing
            from it is taken off the ballot. Share Google Drive pictures with “Anyone with the link”.
          </p>
          {problems.length > 0 && (
            <div className="flash err" role="status">
              <span className="mono">Fix in the sheet</span>
              <div>{problems.map((p) => <div key={p}>{p}</div>)}</div>
            </div>
          )}
          {nominees.length > 0 && (
            <>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Category</th><th>Name</th><th>LinkedIn</th><th>Image</th><th>About</th></tr></thead>
                  <tbody>
                    {nominees.map((n, i) => (
                      <tr key={i}>
                        <td>{CATEGORIES[n.roleId] || '?'}</td>
                        <td>{n.name || '?'}</td>
                        <td>{n.linkedin}</td>
                        <td>{n.img ? 'Yes' : 'None, shows the mascot'}</td>
                        <td>{n.about}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" className="btn dark sm" disabled={busy || problems.length > 0} onClick={publish}>
                {busy ? 'Saving…' : `Publish ${nominees.length} nominees`}
              </button>
            </>
          )}
        </div>
      </Window>

      {editing && (
        <Window title={editing.id ? `Edit ${editing.name}` : 'Add a nominee'}>
          {row.flash}
          <NomineeForm
            key={editing.id || 'new'}
            n={editing.id ? editing : null}
            busy={busy}
            onClose={() => setEditing(null)}
            onSave={(body) => save(editing.id, body, `${body.name.trim()} is saved`)}
          />
        </Window>
      )}

      {!editing && row.flash}
      <Window
        title="Votes so far"
        actions={<button type="button" className="btn dark sm" disabled={busy || !data} onClick={() => openForm({})}>Add nominee</button>}
      >
        {!live.length ? (
          <div className="empty"><strong>{data ? 'No nominees yet' : 'Loading…'}</strong></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Category</th><th>Name</th><th>Votes</th><th>Image</th><th>LinkedIn</th><th>Actions</th></tr></thead>
              <tbody>
                {Object.entries(CATEGORIES).flatMap(([id, label]) =>
                  live
                    .filter((n) => n.roleId === id && (n.active || n.votes))
                    .sort((a, b) => b.votes - a.votes)
                    .map((n) => (
                      <tr key={n.id}>
                        <td>{label}</td>
                        <td>{n.name}{!n.active && <span className="muted"> (taken off)</span>}</td>
                        <td><strong>{n.votes}</strong></td>
                        <td>{n.img ? <a href={n.img} target="_blank" rel="noreferrer">Open</a> : '—'}</td>
                        <td><a href={n.linkedin} target="_blank" rel="noreferrer">Open</a></td>
                        <td>
                          <div className="row-actions">
                            {n.active ? (
                              <>
                                <button type="button" className="btn sm" disabled={busy} aria-label={`Edit ${n.name}`} onClick={() => openForm(n)}>Edit</button>
                                <button type="button" className="btn sm danger" disabled={busy} aria-label={`Remove ${n.name}`} onClick={() => takeOff(n)}>Remove</button>
                              </>
                            ) : (
                              <button type="button" className="btn sm" disabled={busy} aria-label={`Put back ${n.name}`} onClick={() => save(n.id, n, `${n.name} is back on the ballot`)}>Put back</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Window>
    </>
  )
}
