import { useLocation } from 'react-router-dom'
import { useSession } from '../lib/session'
import NavBar from '../screens/landing/NavBar'
import '../screens/landing/landing.css'
import './discovery.css'
import '../screens/campus.css'

const LINKS = [
  ['Home', '/'],
  ['Campus', '/campus'],
  ['Profile', '/me'],
]

/** The home page's floating nav and paper, around every screen of the signed-in campus. */
export default function CampusShell({ children, band }) {
  const { go } = useSession()
  const onProfile = useLocation().pathname === '/me'
  const label = onProfile ? 'Campus' : 'Profile'
  return (
    <div className="ln dv cp">
      <NavBar links={LINKS} signedIn join={() => go(onProfile ? '/campus' : '/me')} joinLabel={label} joinShort={label} />
      <main className="ln-wrap cp-main">{children}</main>
      {band && (
        <section className="ln-sec dv-way cp-way">
          <div className="ln-wrap">{band}</div>
        </section>
      )}
    </div>
  )
}
