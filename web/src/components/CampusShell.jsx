import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { useSession } from '../lib/session'
import NavBar from '../screens/landing/NavBar'
import '../screens/landing/landing.css'
import './discovery.css'
import '../screens/campus.css'
import '../screens/night.css'

const LINKS = [
  ['Home', '/'],
  ['Campus', '/campus'],
  ['Profile', '/me'],
]

/** The home page's floating nav and paper, around every screen of the signed-in campus. `wide` lets full-width sections run edge to edge; `back` is [path, label] for the nav's back button; `night` is the dark theme of the awards. */
export default function CampusShell({ children, band, wide = false, night = false, back }) {
  const { go } = useSession()
  const { pathname } = useLocation()
  const onProfile = pathname === '/me'
  const how = useNavigationType()
  // a new page starts at its top; going back keeps the browser's own position
  useEffect(() => {
    if (how !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
  const label = onProfile ? 'Campus' : 'Profile'
  return (
    <div className={`ln dv cp${night ? ' night' : ''}`}>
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
