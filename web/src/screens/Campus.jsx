import { Link } from 'react-router-dom'
import { useSession } from '../lib/session'
import { mascotFor } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { NOMINATIONS_OPEN } from '../lib/medals'
import { useMentorship } from '../components/Mentorship'
import IkigaiInvite from '../components/IkigaiInvite'
import CampusShell from '../components/CampusShell'
import { Arrow } from './landing/icons'

/** Where a student lands after sign-up: their role, and three doors to open in any order. */
export default function Campus() {
  const { profile, user, goDiscover } = useSession()
  const mentorship = useMentorship()
  const role = ROLES.find((r) => r.id === profile.selectedRole?.id)
  const name = profile.displayName || user?.displayName || 'there'
  // the quiz's best match, when the student took it
  const match = profile.hasAnswers && [...(profile.roles || [])].sort((a, b) => (b.score || 0) - (a.score || 0))[0]?.id
  const source = role ? (match === role.id ? 'Your quiz match' : 'You picked this') : ''

  const tiles = [
    {
      to: '/discover', tone: 'sky', img: '/campus/compass.webp', kicker: 'Find your fit', title: 'Discover',
      text: 'Ikigai, the six roles and a short quiz to find where you fit.',
      cta: 'Explore roles',
    },
    {
      to: NOMINATIONS_OPEN ? '/campus/awards' : '/vote', tone: 'yellow', img: '/campus/award.webp', kicker: 'Student of the Year', title: 'Awards',
      text: NOMINATIONS_OPEN
        ? 'Six awards, one for each role. Nominate yourself with proof of your work.'
        : 'Six awards, one for each role. Meet the nominees and vote once in each.',
      cta: NOMINATIONS_OPEN ? 'See the awards' : 'See the nominees',
    },
    {
      to: '/campus/programs', tone: 'mint', img: '/campus/cap.webp', kicker: 'Free mentorship', title: 'Programs',
      text: `${mentorship.name}: ${mentorship.tagline}`,
      cta: 'See programs',
    },
  ]

  return (
    <CampusShell>
      <section className="cp-hero" aria-labelledby="cp-h">
        <div>
          <h1 id="cp-h">
            Hi {name}, where to <span className="ln-hand-em ln-tagword ln-tagword--y">today?</span>
          </h1>
          <p className="ln-lead">Find your role, {NOMINATIONS_OPEN ? 'go for an award' : 'vote in the awards'}, or join a mentorship program.</p>
        </div>
        <div className={`cp-me ${role ? `r-${role.id}` : ''}`}>
          <span className="cp-av"><img src={mascotFor(role?.id)} alt="" /></span>
          <div>
            {source && <p className="cp-me-src">{source}</p>}
            <p className="cp-me-name">{role ? role.name : 'No role yet'}</p>
            <p className="cp-me-text">{role ? role.text : 'Pick one, or take the quiz to find it.'}</p>
          </div>
          <Link className="cp-cta light sm cp-me-change" to="/role">{role ? 'Change role' : 'Pick a role'}</Link>
          <IkigaiInvite className="cp-me-quiz" retake={profile.hasAnswers} onClick={() => goDiscover('quiz')} />
        </div>
      </section>

      <ul className="cp-tiles">
        {tiles.map(({ to, tone, img, kicker, title, text, cta }, i) => (
          <li key={to} className={`cp-tile ${tone}`}>
            <div className="cp-tile-art">
              <span className="cp-tile-no" aria-hidden="true">0{i + 1}</span>
              <img src={img} alt="" />
            </div>
            <div className="cp-tile-body">
              <p className="cp-tile-kicker">{kicker}</p>
              <h2>{title}</h2>
              <p>{text}</p>
              <Link to={to} className="cp-cta cp-go">{cta} <Arrow /></Link>
            </div>
          </li>
        ))}
      </ul>
    </CampusShell>
  )
}
