import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Arrow } from './icons'
import { deck } from './data'

// Floating nav: the main bar (logo, section links, menu button) and a separate
// call-to-action bar with a mascot, both sticky over the page.

const SECTIONS = [
  ['What we do', 'what-we-do'],
  ['Events', 'done'],
  ['Products', 'products'],
  ['Team', 'team'],
]

function MenuIcon({ open }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {open ? (
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      ) : (
        <path d="M5 9h14M5 15h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      )}
    </svg>
  )
}

export default function NavBar({ SectionLink, signedIn, join, joinLabel, joinShort = signedIn ? 'Campus' : 'Join', goLogin, links, back }) {
  const [open, setOpen] = useState(false)
  const bar = useRef(null)
  const toggle = useRef(null)

  // close on Escape or a click outside the bar
  useEffect(() => {
    if (!open) return undefined
    const key = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggle.current?.focus()
      }
    }
    const click = (e) => {
      if (!bar.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', click)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', click)
    }
  }, [open])

  const close = () => setOpen(false)

  // Signed-in campus screens pass their own page links; the public pages list the landing sections.
  const items = links
    ? links.map(([label, to]) => [to, <NavLink to={to} end>{label}</NavLink>])
    : SECTIONS.map(([label, id]) => [id, <SectionLink to={id}>{label}</SectionLink>])

  return (
    <header className={signedIn ? 'fn is-in' : 'fn'}>
      <div className="fn-in">
        {back && (
          <Link to={back[0]} className="fn-back" aria-label={`Back to ${back[1]}`} title={`Back to ${back[1]}`}>
            <Arrow dir="left" />
          </Link>
        )}
        <div className="fn-bar" ref={bar}>
          <Link to="/" className="fn-logo" aria-label="SapiensCampus home">
            <img src="/lufy-icon.webp" alt="" width="34" height="34" />
            <span>SapiensCampus</span>
          </Link>

          <nav className="fn-links" aria-label="Sections">
            <ul>
              {items.map(([key, link]) => (
                <li key={key}>{link}</li>
              ))}
            </ul>
          </nav>

          <button
            type="button"
            ref={toggle}
            className="fn-menu-btn"
            aria-expanded={open}
            aria-controls="fn-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <MenuIcon open={open} />
          </button>

          <div id="fn-menu" className="fn-menu" hidden={!open}>
            <ul className="fn-menu-sections">
              {items.map(([key, link]) => (
                <li key={key} onClick={close}>{link}</li>
              ))}
            </ul>
            {!links && (
              <ul className="fn-menu-more">
                {signedIn && (
                  <>
                    <li><Link to="/campus" onClick={close}>Campus</Link></li>
                    <li><Link to="/me" onClick={close}>Profile</Link></li>
                  </>
                )}
                <li><Link to="/activities" onClick={close}>All activities</Link></li>
                <li>
                  <a href={deck} download="Sapiens-Campus-Sponsorship-Deck-2026.pdf" onClick={close}>
                    Sponsorship deck
                  </a>
                </li>
                {!signedIn && (
                  <li>
                    <button type="button" onClick={() => { close(); goLogin() }}>Log in</button>
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>

        <button type="button" className="fn-cta" onClick={join}>
          <span className="fn-cta-label">{joinLabel}</span>
          <span className="fn-cta-short" aria-hidden="true">{joinShort}</span>
          <span className="fn-cta-face" aria-hidden="true">
            <img src="/mascots/lufy-varsity.webp?v=3" alt="" />
          </span>
          <Arrow />
        </button>
      </div>
    </header>
  )
}
