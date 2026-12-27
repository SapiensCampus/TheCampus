import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { SessionProvider, useSession } from './lib/session'
import { ProgramProvider } from './lib/program'
import { Header } from './components/Chrome'
import CampusShell from './components/CampusShell'
import Landing from './screens/Landing'
import Activities from './screens/Activities'
import Discovery from './components/Discovery'
import { Intro, Invite, ProfileSteps, SignIn } from './screens/Start'
import Quiz from './screens/Quiz'
import Result from './screens/Result'
import Me from './screens/Me'
import Program from './screens/Program'
import Role from './screens/Role'
import Campus from './screens/Campus'
import { AwardNominate, Awards } from './screens/Awards'
import { NOMINATIONS_OPEN } from './lib/medals'
import CampusPrograms from './screens/CampusPrograms'
import Mentor from './screens/Mentor'
import Vote from './screens/Vote'
import Verify from './screens/Verify'
import BootScene from './components/BootScene'
import ProfileWait from './components/ProfileWait'
import Splash from './components/Splash'
import './App.css'
import './duo.css'

function Boot() {
  return <BootScene />
}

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
  if ((loading || !authChecked) && pathname !== '/') return <Boot />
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
    </div>
  )
}
