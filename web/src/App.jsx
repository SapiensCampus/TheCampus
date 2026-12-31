import { Suspense, lazy } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
// Every screen's styles, in this order: later files override earlier ones, so they must not arrive with the screens.
import './screens/landing/landing.css'
import './components/discovery.css'
import './screens/campus.css'
import './screens/night.css'
import './components/vote-banner.css'
import './components/what-we-do.css'
import './screens/start-profile.css'
import './screens/start-auth.css'
import './screens/quiz.css'
import './components/lufy-loader.css'
import './screens/result.css'
import './screens/vote.css'
import './App.css'
import './duo.css'
import { SessionProvider, useSession } from './lib/session'
import { ProgramProvider } from './lib/program'
import { Header } from './components/Chrome'
import Landing from './screens/Landing'
import { NOMINATIONS_OPEN } from './lib/medals'
import BootScene from './components/BootScene'
import ProfileWait from './components/ProfileWait'
import Splash from './components/Splash'

/** Reloads the page, at most once a minute. False when it has just done so, or can't tell. */
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem('sc-reloaded')) < 60_000) return false
    sessionStorage.setItem('sc-reloaded', Date.now())
  } catch {
    return false // storage blocked
  }
  window.location.reload()
  return true
}

function LoadFailed() {
  return (
    <div className="err-screen" role="alert">
      <Header login={false} />
      <h1>Couldn’t load this page</h1>
      <p className="muted">Check your connection.</p>
      <button type="button" className="btn dark" onClick={() => window.location.reload()}>Try again</button>
    </div>
  )
}

/** A screen that downloads when it is first opened. A deploy removes the old files, so a tab left open reloads to get the new ones. */
const screen = (load, name = 'default') =>
  lazy(() =>
    load().then(
      (file) => ({ default: file[name] }),
      () => (reloadOnce() ? new Promise(() => {}) : { default: LoadFailed }), // the loading scene stays up until the page goes
    ),
  )

const start = () => import('./screens/Start')
const awards = () => import('./screens/Awards')
const Activities = screen(() => import('./screens/Activities'))
const Discovery = screen(() => import('./components/Discovery'))
const Intro = screen(start, 'Intro')
const Invite = screen(start, 'Invite')
const ProfileSteps = screen(start, 'ProfileSteps')
const SignIn = screen(start, 'SignIn')
const Quiz = screen(() => import('./screens/Quiz'))
const Result = screen(() => import('./screens/Result'))
const Me = screen(() => import('./screens/Me'))
const Program = screen(() => import('./screens/Program'))
const Role = screen(() => import('./screens/Role'))
const Campus = screen(() => import('./screens/Campus'))
const Awards = screen(awards, 'Awards')
const AwardNominate = screen(awards, 'AwardNominate')
const CampusPrograms = screen(() => import('./screens/CampusPrograms'))
const Mentor = screen(() => import('./screens/Mentor'))
const Vote = screen(() => import('./screens/Vote'))
const Verify = screen(() => import('./screens/Verify'))
const legal = () => import('./screens/Legal')
const Privacy = screen(legal, 'Privacy')
const Terms = screen(legal, 'Terms')
const CampusShell = screen(() => import('./components/CampusShell'))

/** Signed-in students with a finished profile and, for `role`, a picked role. Others go where they belong. */
function Require({ role = false }) {
  const { user, profile, profileReady, homeFor } = useSession()
  if (!user) return <Navigate to="/" replace />
  if (!profile) return profileReady ? <Navigate to={homeFor(null)} replace /> : <ProfileWait />
  if (role ? !profile.selectedRole?.id : !profile.collegeId) return <Navigate to={homeFor(profile)} replace />
  return <Outlet />
}

export default function App() {
  return (
    <SessionProvider>
      <Screens />
      <Splash />
    </SessionProvider>
  )
}

function Screens() {
  const { loading, authChecked, error, pack } = useSession()
  const { pathname } = useLocation()
  // The landing page only needs the session for its Join button's label, so it
  // draws at once instead of leaving a blank screen on refresh while the session
  // loads. Its tree is the same one rendered after loading, so nothing remounts.
  if ((loading || !authChecked) && pathname !== '/') return <BootScene />
  if (error && !pack && !['/privacy', '/terms'].includes(pathname)) {
    return (
      <div className="err-screen">
        <Header login={false} />
        <h1>Couldn’t load questions</h1>
        <p className="muted">{error}</p>
      </div>
    )
  }
  return (
    <div className="app">
      <Suspense fallback={<BootScene />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/activities" element={<Activities />} />
          <Route path="/about" element={<Navigate to="/" replace />} />
          <Route path="/home" element={<Navigate to="/campus" replace />} />
          <Route path="/start/invite" element={<Invite />} />
          <Route path="/start/signin" element={<SignIn />} />
          <Route path="/start/profile" element={<ProfileSteps />} />
          <Route path="/start/intro" element={<Intro />} />
          <Route path="/quiz" element={<Quiz />} />
          <Route path="/result" element={<Result />} />
          <Route path="/vote" element={<Vote />} />
          {!NOMINATIONS_OPEN && <Route path="/campus/awards/*" element={<Navigate to="/vote" replace />} />}
          <Route path="/awards" element={<Navigate to={NOMINATIONS_OPEN ? '/campus/awards' : '/vote'} replace />} />
          <Route path="/mentor" element={<Mentor />} />
          <Route path="/verify/:id" element={<Verify />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route element={<Require />}>
            <Route path="/campus" element={<Campus />} />
            <Route path="/discover" element={<Discovery />} />
            {NOMINATIONS_OPEN && <Route path="/campus/awards" element={<Awards />} />}
            {NOMINATIONS_OPEN && <Route path="/campus/awards/:roleId" element={<AwardNominate />} />}
            <Route path="/campus/programs" element={<ProgramProvider key="campus"><CampusPrograms /></ProgramProvider>} />
            <Route path="/role" element={<ProgramProvider key="role"><Role /></ProgramProvider>} />
            <Route path="/me" element={<ProgramProvider key="me"><Me /></ProgramProvider>} />
          </Route>
          <Route element={<Require role />}>
            <Route path="/programs/:id" element={<CampusShell><Program /></CampusShell>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  )
}
