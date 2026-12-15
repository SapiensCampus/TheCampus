import { Link } from 'react-router-dom'
import { useSession } from '../lib/session'
import { roleName } from '../lib/format'
import NavBar from '../screens/landing/NavBar'
import '../screens/landing/landing.css'
import './discovery.css'
import '../screens/campus.css'

// Section links in the nav lead back to the landing page, as on /discover.
function HomeSection({ to, className, children }) {
  return (
    <Link to={`/?s=${to}`} className={className}>
      {children}
    </Link>
  )
}

/** The home page's floating nav and paper, around every screen of the signed-in campus. */
export default function CampusShell({ children, band }) {
  const { profile, go } = useSession()
  const role = profile?.selectedRole
  return (
    <div className="ln dv cp">
      <NavBar
        SectionLink={HomeSection}
        signedIn
        join={() => go(role ? '/home' : '/role')}
        joinLabel={role ? `${roleName(role.id)} home` : 'Pick a role'}
        joinShort={role ? 'Home' : 'Role'}
        goLogin={() => {}}
      />
      <main className="ln-wrap cp-main">{children}</main>
      {band && (
        <section className="ln-sec dv-way cp-way">
          <div className="ln-wrap">{band}</div>
        </section>
      )}
    </div>
  )
}
