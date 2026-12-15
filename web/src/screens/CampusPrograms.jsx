import { Link } from 'react-router-dom'
import { useProgram } from '../lib/program'
import { useSession } from '../lib/session'
import { avatarForRole } from '../lib/roleAvatars'
import { day, roleName } from '../lib/format'
import { Header } from '../components/Chrome'
import { Journey, MentorshipFaq, useMentorship } from '../components/Mentorship'
import LufyLoader from '../components/LufyLoader'
import { STATUS } from './Main'
import './campus.css'

/** Programs: your role first, then the programs you can apply to. */
export default function CampusPrograms() {
  const { profile, go } = useSession()
  const { data, error, reload } = useProgram()
  const mentorship = useMentorship()
  const role = profile.selectedRole
  const avatar = avatarForRole(role)
  const from = { state: { from: '/campus/programs' } }

  return (
    <div className="campus">
      <Header login={false} />
      <main className="campus-main narrow">
        <Link className="back" to="/campus">← Campus</Link>
        <h1>{mentorship.name}</h1>
        <p className="lead">{mentorship.tagline}</p>

        <section className="step">
          <h2><b>1</b> Your role</h2>
          {role ? (
            <div className="role-line">
              {avatar && <img src={avatar.src} alt="" width="56" height="56" />}
              <p>You’ll apply as a <strong>{roleName(role.id)}</strong> learner.</p>
              <Link to="/role" {...from}>Change role</Link>
            </div>
          ) : (
            <>
              <p>Programs are per role. Choose yours, or take the quiz to find it.</p>
              <div className="actions">
                <button type="button" className="btn dark" onClick={() => go('/role', from)}>Choose a role</button>
                <button type="button" className="btn" onClick={() => go('/start/intro')}>Take the quiz</button>
              </div>
            </>
          )}
        </section>

        <section className="step">
          <h2><b>2</b> Pick a program</h2>
          {!role ? (
            <p className="muted">Pick a role first and the programs for it show up here.</p>
          ) : error ? (
            <>
              <p className="form-error" role="alert">{error}</p>
              <button type="button" className="btn dark" onClick={reload}>Try again</button>
            </>
          ) : !data ? (
            <div className="inline-loading" aria-busy="true">
              <LufyLoader size={72} label="Loading programs" />
            </div>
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
        </section>

        <h2 className="faq-h">How it works</h2>
        <Journey />
        <MentorshipFaq />
      </main>
    </div>
  )
}
