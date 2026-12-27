import { useSession } from '../lib/session'
import BootScene from './BootScene'
import '../screens/landing/landing.css'
import '../screens/campus.css'

/** Shown while a signed-in student's profile loads, with a way out when it can't. */
export default function ProfileWait() {
  const { profileError, retryProfile, onSignOut } = useSession()
  if (!profileError) return <BootScene />
  return (
    <div className="ln cp">
      <main className="ln-wrap cp-main">
        <div className="cp-panel" role="alert">
          <h1>Couldn’t load your profile</h1>
          <p>{profileError}</p>
          <div className="cp-actions">
            <button type="button" className="cp-cta" onClick={retryProfile}>Try again</button>
            <button type="button" className="cp-cta light" onClick={onSignOut}>Sign out</button>
          </div>
        </div>
      </main>
    </div>
  )
}
