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

