import { NavLink, Outlet } from 'react-router-dom'
import { useSession } from '../lib/session'

export function Header({ login = true }) {
  const { user, profile, onSignOut, go, goLogin, homeFor } = useSession()
  return (
    <header className="site-header">
      <div className="nav-wrap">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault()
            go('/')
          }}
        >
          <img src="/lufy-icon.webp" alt="" />
          <span>
            SapiensCampus<span aria-hidden="true">.</span>
          </span>
        </a>
        {user ? (
          <div className="nav-actions">
            <button type="button" className="linkish" onClick={onSignOut}>
              Sign out
            </button>
            {profile && (
              <button type="button" className="btn dark sm" onClick={() => go(homeFor(profile))}>
                My campus →
              </button>
            )}
          </div>
        ) : login ? (
          <button type="button" className="btn dark sm" onClick={goLogin}>
            Login
          </button>
        ) : null}
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <span>Explore. Evelve. Engineer.</span>
      <span>
        Made for the life beyond class. <span className="y" aria-hidden="true">✳</span>
      </span>
    </footer>
  )
}

/** Lufy with a speech bubble: the Duolingo "owl says" pattern. */
export function LufySays({ children }) {
  return (
    <div className="lufy-says">
      <img src="/lufy-standing.webp" alt="" width="72" height="96" />
      <div className="bubble">{children}</div>
    </div>
  )
}

const svg = (children) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="square">
    {children}
  </svg>
)
const TABS = [
  { to: '/campus', label: 'Campus', icon: svg(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" fill="currentColor" /></>) },
  { to: '/me', label: 'Profile', icon: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 15-5 16 0" /></>) },
  { to: '/', label: 'About', icon: svg(<><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>) },
]

/** Signed-in shell: bottom tabs on phones, left rail on wide screens. */
export function AppShell() {
  return (
    <div className="shell">
      <nav className="tabbar three" aria-label="Main">
        <a className="rail-brand" href="#/campus">
          <img src="/lufy-icon.webp" alt="" />
          <span>SapiensCampus</span>
        </a>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
            <span aria-hidden="true">{t.icon}</span>
            <b>{t.label}</b>
          </NavLink>
        ))}
      </nav>
      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  )
}

/** Full-screen lesson frame: X, progress bar, content, sticky bottom bar. */
export function LessonShell({ progress, total, onClose, footer, children, label, segments = 0 }) {
  return (
    <div className="lesson">
      <div className="lesson-top">
        <button type="button" className="lesson-x" onClick={onClose} aria-label="Leave lesson">
          ×
        </button>
        <div
          className="lesson-bar"
          role="progressbar"
          aria-label={label || 'Lesson progress'}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={progress}
        >
          {segments > 1 ? (
            Array.from({ length: segments }, (_, i) => {
              const size = total / segments
              const fill = Math.min(1, Math.max(0, (progress - i * size) / size))
              return <i key={i} className="seg-cell"><b style={{ width: `${fill * 100}%` }} /></i>
            })
          ) : (
            <b style={{ width: `${total ? (progress / total) * 100 : 0}%` }} />
          )}
        </div>
      </div>
      <div className="lesson-body">{children}</div>
      <div className="lesson-foot">{footer}</div>
    </div>
  )
}
