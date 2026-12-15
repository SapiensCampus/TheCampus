import { Link } from 'react-router-dom'
import { useSession } from '../lib/session'
import { mascotFor } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { useMentorship } from '../components/Mentorship'
import CampusShell from '../components/CampusShell'
import { Cap, Compass, Trophy } from '../components/CampusIcons'

/** Where a student lands after onboarding: their role, and three doors. */
export default function Campus() {
  const { profile, user, onSignOut } = useSession()
  const mentorship = useMentorship()
  const role = ROLES.find((r) => r.id === profile.selectedRole?.id)
  const name = profile.displayName || user?.displayName || 'there'

  const tiles = [
    {
      to: '/role', tone: 'sky', Icon: Compass, title: 'Discover',
      text: 'Pick the role that fits you, or take the quiz to find it.',
      cta: role ? 'Change my role' : 'Find my role',
    },
    {
      to: '/campus/awards', tone: 'yellow', Icon: Trophy, title: 'Awards',
      text: 'Student of the Year. Six awards, one for each role. Nominate yourself with proof of your work.',
      cta: 'See the awards',
    },
    {
      to: '/campus/programs', tone: 'mint', Icon: Cap, title: 'Programs',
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
          <p className="ln-lead">Find your role, go for an award, or join a mentorship program.</p>
        </div>
        <div className={`cp-me ${role ? `r-${role.id}` : ''}`}>
          <span className="cp-av"><img src={mascotFor(role?.id)} alt="" /></span>
          <div>
            <p className="cp-me-name">{role ? role.name : 'No role yet'}</p>
            <p className="cp-me-text">{role ? role.text : 'Pick one to get started.'}</p>
          </div>
          <Link className="ln-btn sm" to="/role">{role ? 'Change role' : 'Pick a role'}</Link>
        </div>
      </section>

      <ul className="cp-tiles">
        {tiles.map(({ to, tone, Icon, title, text, cta }) => (
          <li key={to} className={`cp-tile ${tone}`}>
            <div className="cp-tile-top">
              <span className="cp-icon"><Icon /></span>
              <h2>{title}</h2>
            </div>
            <p>{text}</p>
            <Link to={to} className="ln-btn dark sm cp-go">{cta}</Link>
          </li>
        ))}
      </ul>

      <p className="cp-foot">
        {role && <><Link to="/me">Profile</Link> <span aria-hidden="true">·</span> </>}
        <button type="button" onClick={onSignOut}>Sign out</button>
      </p>
    </CampusShell>
  )
}
