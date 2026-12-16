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

/** The home page's floating nav and paper, around every screen of the signed-in campus. `wide` lets full-width sections run edge to edge; `back` is [path, label] for the nav's back button. */
export default function CampusShell({ children, band, wide = false, back }) {
  const { go } = useSession()
  const onProfile = useLocation().pathname === '/me'
  const label = onProfile ? 'Campus' : 'Profile'
  return (
    <div className="ln dv cp">
      <NavBar back={back} links={LINKS} signedIn join={() => go(onProfile ? '/campus' : '/me')} joinLabel={label} joinShort={label} />
      {wide ? <main className="cp-wide">{children}</main> : <main className="ln-wrap cp-main">{children}</main>}
      {band && (
        <section className="ln-sec dv-way cp-way">
          <div className="ln-wrap">{band}</div>
        </section>
      )}
    </div>
  )
}
