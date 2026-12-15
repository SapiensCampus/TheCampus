import { Link } from 'react-router-dom'
import { useSession } from '../lib/session'
import { avatarForRole } from '../lib/roleAvatars'
import { roleName } from '../lib/format'
import { Header, LufySays } from '../components/Chrome'
import { useMentorship } from '../components/Mentorship'
import './campus.css'

/** Where a student lands after onboarding: three doors. */
export default function Campus() {
  const { profile, user } = useSession()
  const mentorship = useMentorship()
  const role = profile.selectedRole
  const avatar = avatarForRole(role)

  const doors = [
    {
      to: '/role',
      tone: 'sky',
      icon: avatar?.src || '/lufy-icon.webp',
      title: 'Discover',
      text: 'Pick the role that fits you, or take the quiz to find it.',
      chip: role ? `Your role: ${roleName(role.id)}` : 'Start here',
    },
    {
      to: '/campus/awards',
      tone: 'yellow',
      icon: '/avatars/leaders-wolf.svg',
      title: 'Awards',
      text: 'Student of the Year. Nominate yourself in your role.',
      chip: '6 awards · Nominations open',
    },
    {
      to: '/campus/programs',
      tone: 'mint',
      icon: '/avatars/planners-spider.svg',
      title: 'Programs',
      text: `${mentorship.name}: ${mentorship.tagline}`,
      chip: 'Free · Apply with your role',
    },
  ]

  return (
    <div className="campus">
      <Header login={false} />
      <main className="campus-main">
        <LufySays>
          Hi {profile.displayName || user?.displayName || 'there'}! <strong>Where to today?</strong>
        </LufySays>
        <ul className="doors">
          {doors.map((d) => (
            <li key={d.to}>
              <Link to={d.to} className={`door ${d.tone}`}>
                <img src={d.icon} alt="" width="72" height="72" />
                <h2>{d.title}</h2>
                <p>{d.text}</p>
                <em>{d.chip}</em>
                <span className="go" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
        {role && (
          <p className="campus-foot">
            <Link to="/home">My role page</Link> · <Link to="/me">Profile</Link>
          </p>
        )}
      </main>
    </div>
  )
}
