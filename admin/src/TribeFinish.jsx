import { useState } from 'react'
import { setRecognition } from './api'
import { showDate } from './dates'
import { counts, MESSAGE_KINDS, messages, STUDENT_APP, toCsv, whatsappLink } from './exports'
import { Empty, Problem } from './TribeStudents'
import { useStudents } from './useStudents'

function download(name, text) {
  const link = document.createElement('a')
  // The byte order mark makes spreadsheet apps read the file as UTF-8.
  link.href = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function Finisher({ row, busy, onChange }) {
  const { certificate } = row
  const name = row.name || row.email
  const button = (label, body, dark) => (
    <button type="button" className={`btn sm${dark ? ' dark' : ''}`} disabled={busy} aria-label={`${label}: ${name}`} onClick={() => onChange(row, body)}>
      {label}
    </button>
  )
  return (
    <li className="tribe-card">
      <div>
        <h3>{certificate?.name || name}</h3>
        <p className="muted">{[row.email, row.mobile].filter(Boolean).join(', ')}</p>
        {certificate ? (
          <p>
            Certificate <a href={`${STUDENT_APP}/#/verify/${certificate.id}`} target="_blank" rel="noreferrer">{certificate.id}</a>
            {certificate.revoked ? ' (revoked)' : `, issued ${showDate(certificate.issuedOn)}`}
          </p>
        ) : (
          <p className="muted">Waiting for the student to confirm their name.</p>
        )}
        <p className="why">{row.address || 'No delivery address yet.'}</p>
        <p className="muted">
          {row.goodiesSentAt ? `Goodies sent ${showDate(row.goodiesSentAt)}.` : 'Goodies not sent.'}{' '}
          {row.admittedAt ? `Admitted ${showDate(row.admittedAt)}.` : 'Not admitted yet.'}
        </p>
      </div>
      <span className={`tag${row.admittedAt ? ' mint' : ''}`}>{row.admittedAt ? 'Admitted' : 'Completed'}</span>
      <div className="row">
        {!certificate && button('Issue certificate', { certificate: 'issue' })}
        {certificate && !certificate.revoked && button('Revoke certificate', { certificate: 'revoke' })}
        {certificate?.revoked && button('Restore certificate', { certificate: 'restore' })}
        {button(row.goodiesSentAt ? 'Undo goodies sent' : 'Mark goodies sent', { goodiesSent: !row.goodiesSentAt }, !row.goodiesSentAt)}
        {button(row.admittedAt ? 'Undo admission' : 'Admit to campus', { admitted: !row.admittedAt }, !row.admittedAt)}
      </div>
    </li>
  )
}

function Messages({ tribe, rows }) {
  const [kind, setKind] = useState('week1')
  const [copied, setCopied] = useState('')
  const [error, setError] = useState('')
  const list = messages(kind, tribe, rows)

  async function copy(uid, text) {
    setError('')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(uid)
    } catch {
      setError('Copying didn’t work. Select the text and copy it yourself.')
    }
  }

  return (
    <>
      <h3>Messages</h3>
      <label className="field">
        <span>Message</span>
        <select value={kind} onChange={(e) => { setKind(e.target.value); setCopied('') }}>
          {MESSAGE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </label>
      {error && <p className="flash err" role="alert">{error}</p>}
      {!list.length && (
        <p className="muted">{kind === 'shortlist' && !tribe.shortlistedAt ? 'Confirm the shortlist first.' : 'No one to message yet.'}</p>
      )}
      <ul className="tribe-list">
        {list.map(({ row, text }) => (
          <li key={row.uid} className="tribe-card">
            <div>
              <h3>{row.name || row.email}</h3>
              <p className="why">{text}</p>
            </div>
            <div className="row">
              {row.mobile ? (
                <a className="btn sm dark" href={whatsappLink(row.mobile, text)} target="_blank" rel="noreferrer">Open in WhatsApp</a>
              ) : (
                <span className="muted">No mobile number.</span>
              )}
              <button type="button" className="btn sm" onClick={() => copy(row.uid, text)}>
                {copied === row.uid ? 'Copied' : 'Copy message'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function Finish({ tribe }) {
  const students = useStudents(tribe.id)
  const { data, busy, run, setData } = students
  const rows = data?.applications || []
  const total = counts(rows)
  const finished = rows.filter((r) => r.completed)

  async function change(row, body) {
    if (body.certificate === 'revoke' && !window.confirm('Revoke this certificate? Its public link will show it as withdrawn.')) return
    const res = await run(() => setRecognition(tribe.id, row.uid, body))
    if (res) setData(res)
  }

  return (
    <div className="stack">
      <Problem students={students} />
      {data && (
        <>
          <dl className="counts">
            {[['Joined', total.joined], ['Active', total.active], ['Shortlisted', total.shortlisted], ['Completed', total.completed]].map(([label, n]) => (
              <div key={label} className="stat">
                <dt className="label">{label}</dt>
                <dd><strong>{n}</strong></dd>
              </div>
            ))}
          </dl>
          <div>
            <button type="button" className="btn sm" disabled={!rows.length} onClick={() => download(`${data.tribe.roleId}-tribe-${data.tribe.startDate}.csv`, toCsv(rows))}>
              Export CSV
            </button>
          </div>
          <h3>Finished students</h3>
          {!finished.length && <Empty title="No one has finished yet">Students appear here once their week 4 goal is approved.</Empty>}
          {finished.length > 0 && <p className="muted">Admitted students see the WhatsApp link set in the Campus tab.</p>}
          <ul className="tribe-list">
            {finished.map((r) => <Finisher key={r.uid} row={r} busy={busy} onChange={change} />)}
          </ul>
          <Messages tribe={data.tribe} rows={rows} />
        </>
      )}
    </div>
  )
}
