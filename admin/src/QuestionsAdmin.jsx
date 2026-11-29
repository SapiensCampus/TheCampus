import { useState } from 'react'
import {
  batchDeleteQuestions,
  createQuestion,
  deleteQuestion,
  importQuestions,
  listQuestions,
  updateQuestion,
} from './api'
import { saveFile } from './download'
import { AREAS, AREA_COLORS, Pager, Stat, Window, useAction, useData } from './ui'

const EMPTY_QUESTION = { id: '', area: 'R', title: '', cue: '', icon: 'spark', scene: '', sortOrder: 0, active: true }
/** One discovery set per page: 5 questions × 6 RIASEC types. */
const PER_TYPE = 5
const PAGE_SIZE = AREAS.length * PER_TYPE

const plural = (n) => `${n} question${n === 1 ? '' : 's'}`

const PENCIL = 'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5ZM15 5l4 4'
const TRASH = 'M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6'

function Icon({ d, size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

function QuestionForm({ question, editing, busy, onSave, onCancel }) {
  const [form, setForm] = useState(question)
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const input = (key, label, props, className = 'field') => (
    <label className={className}>
      <span>{label}</span>
      <input value={form[key]} onChange={(e) => set(key, e.target.value)} {...props} />
    </label>
  )
  return (
    <Window title={editing ? `Edit · ${question.id}` : 'Create question'}>
      <form
        className="grid two"
        onSubmit={(e) => {
          e.preventDefault()
          onSave({ ...form, sortOrder: Number(form.sortOrder) })
        }}
      >
        {input('id', 'ID', { required: true, disabled: editing, placeholder: 'R1', autoFocus: true })}
        <label className="field">
          <span>Area</span>
          <select value={form.area} onChange={(e) => set('area', e.target.value)}>
            {AREAS.map((area) => <option key={area}>{area}</option>)}
          </select>
        </label>
        {input('title', 'Title', { required: true }, 'field wide')}
        {input('cue', 'Cue', {}, 'field wide')}
        {input('icon', 'Icon')}
        {input('scene', 'Scene')}
        {input('sortOrder', 'Sort order', { type: 'number' })}
        <label className="check">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
          Active in pack
        </label>
        <div className="wide row">
          <button disabled={busy} type="submit" className="btn dark">
            {editing ? 'Update question' : 'Create question'}
          </button>
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </Window>
  )
}

/** Shown when an imported file repeats ids that are already in the pack. */
function ImportDialog({ prompt, busy, onImport, onClose }) {
  const { questions, matching } = prompt
  const added = questions.length - matching.length
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <Window
          title="Import · Overwrite Confirmation"
          actions={
            <button
              type="button"
              className="btn-icon"
              style={{ width: 28, height: 28, minWidth: 28, minHeight: 28 }}
              onClick={onClose}
              title="Close"
              aria-label="Close confirmation dialog"
            >
              ✕
            </button>
          }
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <p>The import file contains <strong>{plural(questions.length)}</strong>.</p>
            <div className="callout yellove">
              <strong>{matching.length} with an ID already in the pack:</strong>
              <p className="mono" style={{ fontSize: 12, marginTop: 4 }}>
                {matching.slice(0, 10).join(', ')}
                {matching.length > 10 ? ` (+${matching.length - 10} more)` : ''}
              </p>
            </div>
            <p className="muted" style={{ fontSize: 13 }}>
              Do you want to overwrite the existing records with the imported content, or keep existing records and only
              append new ones?
            </p>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              <button type="button" className="btn dark sm" disabled={busy} onClick={() => onImport(true)}>
                Overwrite matching ({matching.length})
              </button>
              {added > 0 && (
                <button type="button" className="btn sm" disabled={busy} onClick={() => onImport(false)}>
                  Keep existing &amp; Append new ({added})
                </button>
              )}
              <button type="button" className="btn sm ghost" disabled={busy} onClick={onClose}>Cancel</button>
            </div>
          </div>
        </Window>
      </div>
    </div>
  )
}

/** Reads an import file. The server checks each question, the 90 limit and the balance across types. */
async function readPack(file) {
  let json
  try {
    json = JSON.parse(await file.text())
  } catch {
    throw new Error('Invalid JSON file format.')
  }
  const raw = json.pack || json
  const list = Array.isArray(raw) ? raw : raw.questions
  if (!list?.length) throw new Error('File must contain a questions array (e.g. { "questions": [...] }).')
  const questions = list.map((q) => ({
    ...q,
    id: String(q.id || '').trim(),
    area: String(q.area || '').trim().toUpperCase(),
  }))
  const repeated = questions.find((q, i) => q.id && questions.findIndex((other) => other.id === q.id) !== i)
  if (repeated) throw new Error(`Duplicate question ID "${repeated.id}" found within the imported file.`)
  return { meta: Array.isArray(raw) ? {} : raw, questions }
}

export default function QuestionsAdmin({ canDelete }) {
  const { busy, flash, run, setMessage, setError } = useAction()
  const [data, , reload] = useData(listQuestions, setError)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState([])
  const [form, setForm] = useState(null) // null | { question, editing }
  const [importPrompt, setImportPrompt] = useState(null)

  const pack = data?.pack
  const questions = pack?.questions || []
  const byType = AREAS.map((area) =>
    questions
      .filter((q) => q.area === area)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id.localeCompare(b.id))
  )
  const pages = Math.max(1, Math.ceil(Math.max(...byType.map((list) => list.length)) / PER_TYPE))
  const current = Math.min(page, pages)
  const rows = byType.flatMap((list) => list.slice((current - 1) * PER_TYPE, current * PER_TYPE))
  // Ids deleted since they were ticked no longer count.
  const picked = questions.filter((q) => selected.includes(q.id)).map((q) => q.id)
  const allPicked = questions.length > 0 && picked.length === questions.length

  function openForm(question) {
    // Only the editable fields; stored timestamps stay on the server.
    const fields = Object.entries(EMPTY_QUESTION).map(([key, blank]) => [key, question?.[key] ?? blank])
    setForm({ question: Object.fromEntries(fields), editing: Boolean(question) })
    setMessage('')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const save = (question) =>
    run(async () => {
      if (form.editing) await updateQuestion(question.id, question)
      else await createQuestion(question)
      setForm(null)
      await reload()
    }, form.editing ? 'Question updated' : 'Question created')

  function remove(ids) {
    const one = ids.length === 1
    if (!window.confirm(`Delete ${one ? `question ${ids[0]}` : plural(ids.length)}? This cannot be undone.`)) return
    run(async () => {
      if (one) await deleteQuestion(ids[0])
      else await batchDeleteQuestions(ids)
      if (ids.includes(form?.question.id)) setForm(null)
      setSelected((list) => list.filter((id) => !ids.includes(id)))
      await reload()
    }, `Deleted ${plural(ids.length)}`)
  }

  const exportPack = () =>
    run(async () => {
      const { version, areas, pairs, anchors, questions: all } = (await listQuestions()).pack
      const clean = all.map(({ createdAt: _c, updatedAt: _u, ...q }) => q)
      const json = JSON.stringify({ version, areas, pairs, anchors, questions: clean }, null, 2)
      saveFile(new Blob([json], { type: 'application/json' }), 'questions.export.json')
    }, 'Exported questions JSON')

  function importPack({ meta, questions: incoming }, overwrite) {
    setImportPrompt(null)
    run(
      async () => {
        const res = await importQuestions({ ...pack, ...meta, questions: incoming }, { overwrite })
        await reload()
        return res
      },
      (res) => `Import complete! Pack now has ${res.total} questions (${res.perType} per RIASEC type).`
    )
  }

  async function pickFile(e) {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setError('')
    setMessage('')
    try {
      const next = await readPack(file)
      const matching = next.questions.map((q) => q.id).filter((id) => questions.some((q) => q.id === id))
      if (matching.length) setImportPrompt({ ...next, matching })
      else importPack(next, false)
    } catch (err) {
      setError(err.message)
    } finally {
      input.value = ''
    }
  }

  return (
    <>
      {flash}
      <div className="stats">
        <Stat label="In pack" value={questions.length} note="total questions" />
        <Stat label="Active" value={questions.filter((q) => q.active !== false).length} note="live in product" tone="mint" />
        <Stat
          label="Mode"
          value={!form ? 'Browse' : form.editing ? 'Edit' : 'Create'}
          note={!form ? 'list view' : form.editing ? form.question.id : 'new question'}
          tone="lilac"
        />
      </div>

      <Window title="Import · Export">
        <div className="actions-bar">
          {!form && (
            <button type="button" className="btn dark sm" onClick={() => openForm()}>Create question</button>
          )}
          <button type="button" className="btn sm" onClick={exportPack}>Export JSON</button>
          <label className="btn sm file-btn">
            Import JSON
            <input type="file" accept="application/json,.json" disabled={!pack} onChange={pickFile} />
          </label>
          <a className="btn sm ghost" href="/questions.template.json" download>Download template</a>
        </div>
      </Window>

      {form && (
        <QuestionForm
          key={form.editing ? form.question.id : ''}
          question={form.question}
          editing={form.editing}
          busy={busy}
          onSave={save}
          onCancel={() => setForm(null)}
        />
      )}

      <Window title={`Questions · ${questions.length}${picked.length ? ` (${picked.length} selected)` : ''}`}>
        {!questions.length ? (
          <div className="empty">
            <strong>Empty pack</strong>
            <p className="muted">Create a question or import a JSON pack.</p>
            <button type="button" className="btn dark sm" onClick={() => openForm()}>Create question</button>
          </div>
        ) : (
          <>
            {picked.length > 0 && (
              <div className="batch-toolbar">
                <div className="batch-toolbar-info">
                  <span className="tag mint">{picked.length} selected</span>
                  <span>{allPicked ? 'All questions selected' : `${picked.length} of ${questions.length} questions selected`}</span>
                </div>
                <div className="batch-toolbar-actions">
                  {canDelete && (
                    <button type="button" className="btn sm danger" disabled={busy} onClick={() => remove(picked)}>
                      <Icon d={TRASH} size={14} />
                      Delete selected ({picked.length})
                    </button>
                  )}
                  <button type="button" className="btn sm ghost" onClick={() => setSelected([])}>Deselect all</button>
                </div>
              </div>
            )}

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 44, textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        className="table-check"
                        checked={allPicked}
                        ref={(el) => {
                          if (el) el.indeterminate = picked.length > 0 && !allPicked
                        }}
                        onChange={() => setSelected(allPicked ? [] : questions.map((q) => q.id))}
                        title={allPicked ? 'Deselect all' : 'Select all'}
                        aria-label="Select all questions"
                      />
                    </th>
                    <th>ID</th>
                    <th>Area</th>
                    <th>Title</th>
                    <th>Active</th>
                    <th style={{ width: 100, textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((q) => {
                    const checked = picked.includes(q.id)
                    return (
                      <tr key={q.id} className={checked ? 'selected' : ''}>
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            className="table-check"
                            checked={checked}
                            onChange={() => setSelected(checked ? picked.filter((id) => id !== q.id) : [...picked, q.id])}
                            aria-label={`Select question ${q.id}`}
                          />
                        </td>
                        <td><span className="tag yellove">{q.id}</span></td>
                        <td><span className={`tag ${AREA_COLORS[q.area] || ''}`}>{q.area}</span></td>
                        <td>{q.title}</td>
                        <td>
                          <span className={`tag ${q.active === false ? 'peach' : 'mint'}`}>
                            {q.active === false ? 'Off' : 'On'}
                          </span>
                        </td>
                        <td>
                          <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
                            <button type="button" className="btn-icon" title={`Edit question ${q.id}`} aria-label={`Edit question ${q.id}`} onClick={() => openForm(q)}>
                              <Icon d={PENCIL} />
                            </button>
                            {canDelete && (
                              <button type="button" className="btn-icon danger" title={`Delete question ${q.id}`} aria-label={`Delete question ${q.id}`} onClick={() => remove([q.id])}>
                                <Icon d={TRASH} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              page={current}
              pageSize={PAGE_SIZE}
              total={byType.flat().length}
              hasPrev={current > 1}
              hasNext={current < pages}
              onPrev={() => setPage(current - 1)}
              onNext={() => setPage(current + 1)}
              busy={busy}
            />
            <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
              Each page is one discovery set: {PER_TYPE} questions × {AREAS.length} types ({PAGE_SIZE} total), ordered{' '}
              {AREAS.join(' → ')}.
            </p>
          </>
        )}
      </Window>

      {importPrompt && (
        <ImportDialog
          prompt={importPrompt}
          busy={busy}
          onImport={(overwrite) => importPack(importPrompt, overwrite)}
          onClose={() => setImportPrompt(null)}
        />
      )}
    </>
  )
}
