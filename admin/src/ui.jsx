/** Shared admin pieces: the window frame, messages, paging, and loading and saving state. */
import { useCallback, useEffect, useState } from 'react'

export const AREAS = ['R', 'I', 'A', 'S', 'E', 'C']
export const AREA_COLORS = { R: 'mint', I: 'sky', A: 'lilac', S: 'yellove', E: 'peach', C: 'mint' }

export function Window({ title, titleId, actions, children, className = '' }) {
  return (
    <section className="window">
      <div className="window-bar">
        <div className="window-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="title" id={titleId}>{title}</div>
        {actions}
      </div>
      <div className={`window-body ${className}`}>{children}</div>
    </section>
  )
}

export function Flash({ ok, err }) {
  if (!ok && !err) return null
  return (
    <div className={`flash ${err ? 'err' : 'ok'}`} role="status">
      <span className="mono">{err ? 'Error' : 'Done'}</span>
      <div>{err || ok}</div>
    </div>
  )
}

export function Stat({ label, value, note, tone = '' }) {
  return (
    <div className={`stat ${tone}`}>
      <span className="label">{label}</span>
      <strong>{value}</strong>
      <span>{note}</span>
    </div>
  )
}

export function Pager({ page, pageSize, total, hasNext, hasPrev, onPrev, onNext, busy }) {
  return (
    <div className="pager">
      <span className="pager-meta mono">
        {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="pager-actions">
        <button type="button" className="btn sm ghost" disabled={!hasPrev || busy} onClick={onPrev}>
          ← Prev
        </button>
        <button type="button" className="btn sm ghost" disabled={!hasNext || busy} onClick={onNext}>
          Next →
        </button>
      </div>
    </div>
  )
}

/**
 * Pages over a list already loaded in full. The page clamps when the list shrinks; call `reset` on a new filter.
 * ponytail: the API still sends the whole list; page on the server once a list reaches thousands.
 */
export function usePage(items, pageSize = 25) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(page, pages)
  return {
    rows: items.slice((current - 1) * pageSize, current * pageSize),
    pager: {
      page: current,
      pageSize,
      total: items.length,
      hasPrev: current > 1,
      hasNext: current < pages,
      onPrev: () => setPage(current - 1),
      onNext: () => setPage(current + 1),
    },
    reset: () => setPage(1),
  }
}

/** Busy flag and messages for one screen. `run` does a change and resolves to true when it worked. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function run(action, done = '') {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const result = await action()
      setMessage(typeof done === 'function' ? done(result) : done)
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const flash = <Flash ok={message} err={error} />
  return { busy, flash, run, setMessage, setError }
}

/** Loads on mount. `load` must be a stable function; call `reload` after a change. */
export function useData(load, onError) {
  const [data, setData] = useState(null)
  const reload = useCallback(
    () =>
      load()
        .then((next) => {
          setData(next)
          onError('')
        })
        .catch((err) => onError(err.message)),
    [load, onError]
  )
  useEffect(() => {
    reload()
  }, [reload])
  return [data, setData, reload]
}
