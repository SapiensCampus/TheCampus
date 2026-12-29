import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { auth, googleProvider } from './firebase'
import { getMe } from './api'
import DirectoryAdmin from './DirectoryAdmin'
import InvitesAdmin from './InvitesAdmin'
import NominationsAdmin from './NominationsAdmin'
import ProgramAdmin from './ProgramAdmin'
import QuestionsAdmin from './QuestionsAdmin'
import SettingsAdmin from './SettingsAdmin'
import UsersAdmin from './UsersAdmin'
import VotingAdmin from './VotingAdmin'
import { Flash } from './ui'
import './App.css'

/** The console's pages, in menu order. `isSuper` only hides what the API would refuse. */
const TABS = [
  {
    id: 'users', label: 'Users', mono: 'Students', title: 'Users', sticker: 'Directory ✳',
    desc: 'Signed-up students with scores and join date in one place.',
    render: (isSuper) => <UsersAdmin canManage={isSuper} />,
  },
  {
    id: 'questions', label: 'Questions', mono: 'RIASEC pack', title: 'Questions', sticker: 'Pack editor ✳', mint: true,
    desc: 'Create, edit, import and export the question pack that powers discovery.',
    render: (isSuper) => <QuestionsAdmin canDelete={isSuper} />,
  },
  {
    id: 'invites', label: 'Invites', mono: 'Access', title: 'Invite codes', sticker: 'Gate ✳', mint: true,
    desc: 'Campus codes and each student’s own code for friends: who made it, how many joined, the limit and an on/off switch.',
    render: (isSuper) => <InvitesAdmin isSuper={isSuper} />,
  },
  {
    id: 'programs', label: 'Programs', mono: 'Mentorship', title: 'Programs', sticker: '4 weeks ✳',
    desc: 'Create a 4-week mentorship program, then add a tribe for each role.',
    render: (isSuper) => <ProgramAdmin canCreate={isSuper} />,
  },
  {
    id: 'awards', label: 'Awards', mono: 'Student of the Year', title: 'Award nominations', sticker: 'Self-nominated ✳', mint: true,
    desc: 'Students who nominated themselves for each of the six awards, with their proof link and notes.',
    render: () => <NominationsAdmin />,
  },
  {
    id: 'voting', label: 'Voting', mono: 'Sapiens Awards 2026', title: 'Award voting', sticker: 'One vote per category ✳',
    desc: 'When voting runs, the nominees on the ballot and the votes so far. Students never see the counts.',
    render: () => <VotingAdmin />,
  },
  {
    id: 'colleges', label: 'Colleges', mono: 'Directory', title: 'Colleges & departments', sticker: 'Campus map ✳',
    desc: 'Independent lists of college names and department names for student signup.',
    render: () => <DirectoryAdmin />,
  },
  {
    id: 'campus', label: 'Settings', mono: 'Config', title: 'Settings', sticker: 'Connect ✳',
    desc: 'The campus WhatsApp group that students join after finishing the mentorship.',
    render: () => <SettingsAdmin />,
  },
]

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="pulse" aria-hidden="true" />
      <p className="mono">Checking session</p>
      <h2>Hang tight…</h2>
    </div>
  )
}

function LoginScreen({ error, onError }) {
  const [busy, setBusy] = useState(false)

  async function signIn() {
    onError('')
    setBusy(true)
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <span className="sticker">Admin ✳</span>
        <div className="login-hero">
          <img className="mascot" src="/lufy-standing.webp" alt="" />
          <p className="mono">Sapiens Campus</p>
          <h1>Admin portal</h1>
          <p>Users, questions, and the boring bits that keep campus humming.</p>
        </div>
        <div className="login-body">
          <p className="hint">Sign in with an allowlisted Google account.</p>
          <button type="button" className="btn dark block" disabled={busy} onClick={signIn}>
            {busy ? 'Opening Google…' : 'Continue with Google'}
          </button>
          <Flash err={error} />
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(undefined)
  const [role, setRole] = useState('')
  const [error, setError] = useState('')
  const [tab, setTab] = useState(TABS[0].id)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(
    () =>
      onAuthStateChanged(auth, async (next) => {
        if (!next) return setUser(null)
        try {
          setRole((await getMe()).role)
          setUser(next)
        } catch (err) {
          await signOut(auth)
          setUser(null)
          setError(err.message)
        }
      }),
    []
  )

  if (user === undefined) return <LoadingScreen />
  if (!user) return <LoginScreen error={error} onError={setError} />

  const isSuper = role === 'superadmin'
  const page = TABS.find((t) => t.id === tab)
  const navItems = TABS.map((t, i) => (
    <button
      key={t.id}
      type="button"
      className={`nav-item${t.id === tab ? ' active' : ''}`}
      aria-current={t.id === tab ? 'page' : undefined}
      onClick={() => {
        setTab(t.id)
        setMenuOpen(false)
      }}
    >
      <span className="nav-ico">0{i + 1}</span>
      {t.label}
    </button>
  ))

  return (
    <div className="shell">
      <header className={`topnav${menuOpen ? ' is-open' : ''}`}>
        <div className="topnav-inner">
          <a className="brand" href="/" onClick={(e) => e.preventDefault()}>
            <img src="/lufy-icon.webp" alt="" />
            <div className="brand-text">
              <strong>Sapiens Campus</strong>
              <span>Admin · Explore ✦ Evelve ✦ Engineer</span>
            </div>
          </a>

          <div className="user-chip" title={user.email}>
            {user.photoURL ? (
              <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="avatar">{(user.email || 'A').slice(0, 1).toUpperCase()}</span>
            )}
            <div className="meta">
              <strong>{user.displayName || user.email}</strong>
              <span>{isSuper ? 'Superadmin' : 'Admin'}</span>
            </div>
          </div>

          <button type="button" className="btn sm dark top-signout" onClick={() => signOut(auth)}>Sign out</button>

          <button type="button" className="nav-toggle" aria-label="Toggle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <span className="burger" />
          </button>
        </div>

        <nav className="side-nav side-nav-mobile" aria-label="Mobile">
          {navItems}
          <button type="button" className="btn sm block mobile-signout" onClick={() => signOut(auth)}>Sign out</button>
        </nav>
      </header>

      <div className="layout">
        <aside className="sidebar">
          <nav className="side-nav" aria-label="Admin">{navItems}</nav>
        </aside>

        <main className="main">
          <div className="page-head">
            <div>
              <p className="mono">{page.mono}</p>
              <h1>{page.title}</h1>
              <p>{page.desc}</p>
            </div>
            <span className={`sticker${page.mint ? ' mint' : ''}`}>{page.sticker}</span>
          </div>
          {page.render(isSuper)}
        </main>
      </div>
    </div>
  )
}
