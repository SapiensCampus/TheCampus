import { useEffect, useId, useState } from 'react'
import { matchOptions } from '../lib/search'

/**
 * Type-to-search dropdown over [{ id, name }]. A native <datalist> shows no real dropdown on phones.
 * With `allowNew`, a last option keeps the typed text as a new entry: its value is `new:<text>`.
 */
export function Combobox({ label, placeholder, options, value, onChange, allowNew = false }) {
  const id = useId()
  const typedValue = value?.startsWith('new:') ? value.slice(4) : ''
  const selected = options.find((o) => o.id === value) || (typedValue && { id: value, name: typedValue })
  const [query, setQuery] = useState(null) // null: not typing, show the picked name
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const typed = (query || '').trim()
  const matches = matchOptions(options, query || '')
  const list =
    allowNew && typed.length >= 3 && !options.some((o) => o.name.toLowerCase() === typed.toLowerCase())
      ? [...matches, { id: `new:${typed}`, name: `Not listed? Use “${typed}”` }]
      : matches
  const expanded = open && list.length > 0

  useEffect(() => {
    if (expanded) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [expanded, active, id])

  function show() {
    if (open) return
    setActive(Math.max(0, list.findIndex((o) => o.id === value)))
    setOpen(true)
  }

  function pick(option) {
    onChange(option.id)
    setQuery(null)
    setOpen(false)
  }

  function onType(text) {
    setQuery(text)
    setActive(0)
    setOpen(true)
    const typed = text.trim().toLowerCase()
    onChange(options.find((o) => o.name.toLowerCase() === typed)?.id || '')
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return show()
      if (list.length) setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length)
    } else if (e.key === 'Enter' && open) {
      e.preventDefault()
      if (list[active]) pick(list[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="combo">
        <input
          id={id}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={`${id}-list`}
          aria-activedescendant={expanded ? `${id}-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          required
          placeholder={placeholder}
          value={query ?? selected?.name ?? ''}
          onChange={(e) => onType(e.target.value)}
          onFocus={show}
          onClick={(e) => {
            if (query === null) e.target.select() // typing replaces the picked name
            show()
          }}
          onBlur={() => {
            setOpen(false)
            if (value) setQuery(null)
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <ul className="combo-list" id={`${id}-list`} role="listbox" aria-label={label} hidden={!expanded}>
        {list.map((o, i) => (
          <li
            key={o.id}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()} // keep focus in the input
            onClick={() => pick(o)}
          >
            {o.name}
          </li>
        ))}
      </ul>
      {open && !list.length && (
        <p className="field-hint" role="status">
          No match. Try fewer letters.
        </p>
      )}
    </div>
  )
}
