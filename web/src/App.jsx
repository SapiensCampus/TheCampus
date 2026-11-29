import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { SessionProvider, useSession } from './lib/session'
import { ProgramProvider } from './lib/program'
import { AppShell, Header } from './components/Chrome'
import Landing from './screens/Landing'
import Discovery from './components/Discovery'
import { Intro, Invite, ProfileSteps, SignIn } from './screens/Start'
import Quiz from './screens/Quiz'
import Result from './screens/Result'
import Me from './screens/Me'
import Program from './screens/Program'
import Mentor from './screens/Mentor'
import Verify from './screens/Verify'
import './App.css'
import './duo.css'

function Boot() {
  return (
    <div className="boot">
      <div className="pulse" aria-hidden="true" />
      <p className="mono">Loading</p>
      <h2>Hang tight…</h2>
    </div>
  )
}

/** Signed-in students who picked a role. Everyone else is sent to where they belong. */
function RequireRole() {
  const { user, profile, homeFor } = useSession()
  if (!user) return <Navigate to="/" replace />
  if (!profile) return <Boot />
  if (!profile.selectedRole?.id) return <Navigate to={homeFor(profile)} replace />
  return <Outlet />
}

function Home() {
  const { user, profile, homeFor } = useSession()
  if (user && profile) return <Navigate to={homeFor(profile)} replace />
  return <Landing />
}

export default function App() {
  return (
    <SessionProvider>
      <ProgramProvider>
        <Screens />
      </ProgramProvider>
    </SessionProvider>
  )
}

function Screens() {
  const { loading, authChecked, error, pack } = useSession()
  if (loading || !authChecked) return <Boot />
  if (error && !pack) {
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
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/discover" element={<Discovery />} />
        <Route path="/start/invite" element={<Invite />} />
        <Route path="/start/signin" element={<SignIn />} />
        <Route path="/start/profile" element={<ProfileSteps />} />
        <Route path="/start/intro" element={<Intro />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/result" element={<Result />} />
        <Route path="/mentor" element={<Mentor />} />
        <Route path="/verify/:id" element={<Verify />} />
        <Route element={<RequireRole />}>
          <Route element={<AppShell />}>
            <Route path="/program" element={<Program />} />
            <Route path="/me" element={<Me />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
