import { Link } from 'react-router-dom'
import { useProgram } from '../lib/program'
import { useSession } from '../lib/session'
import { avatarForRole } from '../lib/roleAvatars'
import { day, roleName } from '../lib/format'
import { Earned } from '../components/Recognition'
import { MentorshipFaq, useMentorship } from '../components/Mentorship'
import InviteFriends from '../components/InviteFriends'
import RoleBrief from '../components/RoleBrief'
import LufyLoader from '../components/LufyLoader'

export const STATUS = {
  open: 'Apply now',
  applied: 'Application sent',
  waiting: 'Approved',
  enrolled: 'You’re in',
  declined: 'Not selected',
  closed: 'Applications closed',
}

/** The signed-in main page: the student's role and every program. */
export default function Main() {
  const { profile, user, pack } = useSession()
  const { data, error, reload } = useProgram()
  const mentorship = useMentorship()
  const role = profile.selectedRole
  const avatar = avatarForRole(role)

  return (
    <div className="pad program">
      <div className="profile-head">
        {avatar && <img className="mascot" src={avatar.src} alt={avatar.alt} width="72" height="72" />}
        <div>
          <h1 className="wrap-name">Hi {profile.displayName || user?.displayName || 'there'}</h1>
          <p>Your role: <strong>{roleName(role.id)}</strong></p>
          <Link to="/role">Change role</Link>
        </div>
      </div>

      <RoleBrief
        roleId={role.id}
        skills={Object.values(pack?.roleMap || {}).find((r) => r.id === role.id)?.skills}
        data={data}
      />

      <h2>My programs</h2>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!data ? (
        error ? (
          <button type="button" className="btn dark" onClick={reload}>Try again</button>
        ) : (
          <div className="inline-loading" aria-busy="true">
            <LufyLoader size={88} label="Loading your programs" />
            <p className="muted" aria-hidden="true">Loading your programs…</p>
          </div>
        )
      ) : data.programs.length ? (
        <ul className="learn">
          {data.programs.map((p) => (
            <li key={p.id}>
              <Link to={`/programs/${p.id}`}>
                <strong>{p.title || `${roleName(p.roleId)} tribe`}</strong>
                <small>{day(p.startDate)} to {day(p.endDate)}</small>
                <span className="tag">{p.state === 'enrolled' && data.today > p.endDate ? 'Ended' : STATUS[p.state]}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>No programs yet. Stay tuned for the next {mentorship.name}.</p>
      )}
      <Earned data={data} />
      <InviteFriends />
      <h2 className="faq-h">How {mentorship.name} works</h2>
      <MentorshipFaq />
    </div>
  )
}
