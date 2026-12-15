import { Link } from 'react-router-dom'
import { useProgram } from '../lib/program'
import { useSession } from '../lib/session'
import { mascotFor } from '../lib/roleAvatars'
import { day, roleName } from '../lib/format'
import { Journey, MentorshipFaq, useMentorship } from '../components/Mentorship'
import CampusShell from '../components/CampusShell'
import LufyLoader from '../components/LufyLoader'

const STATUS = {
  open: 'Apply now',
  applied: 'Application sent',
  waiting: 'Approved',
  enrolled: 'You’re in',
  declined: 'Not selected',
  closed: 'Applications closed',
}

/** Programs: your role first, then the programs you can apply to. */
export default function CampusPrograms() {
  const { profile, go } = useSession()
  const { data, error, reload } = useProgram()
  const mentorship = useMentorship()
  const role = profile.selectedRole
  const from = { state: { from: '/campus/programs' } }

  return (
    <CampusShell band={<>
        <h2 className="cp-way-h">How it works</h2>
        <Journey />
        <h3 className="dv-faq-h">Common questions</h3>
        <MentorshipFaq />
      </>}>
      <Link className="cp-back" to="/campus">← Campus</Link>
      <header className="cp-head">
        <h1><span className="ln-hand-em ln-tagword">{mentorship.name}</span></h1>
        <p className="ln-lead">{mentorship.tagline}</p>
      </header>

      <div className="cp-steps">
        <section className="cp-panel">
          <h2>1. Your role</h2>
          {role ? (
            <div className={`cp-role-line r-${role.id}`}>
              <span className="cp-av"><img src={mascotFor(role.id)} alt="" /></span>
              <p>You’ll apply as a <strong>{roleName(role.id)}</strong> learner.</p>
              <Link className="ln-btn sm" to="/role" {...from}>Change role</Link>
            </div>
          ) : (
            <>
              <p>Programs are per role. Choose yours, or take the quiz to find it.</p>
              <div className="cp-actions">
                <button type="button" className="ln-btn dark sm" onClick={() => go('/role', from)}>Choose a role</button>
                <button type="button" className="ln-btn sm" onClick={() => go('/start/intro')}>Take the quiz</button>
              </div>
            </>
          )}
        </section>

        <section className="cp-panel">
          <h2>2. Pick a program</h2>
          {!role ? (
            <p className="cp-muted">Pick a role first. The programs for it show up here.</p>
          ) : error ? (
            <>
              <p className="cp-error" role="alert">{error}</p>
              <button type="button" className="ln-btn dark sm" onClick={reload}>Try again</button>
            </>
          ) : !data ? (
            <LufyLoader size={72} label="Loading programs" />
          ) : data.programs.length ? (
            <ul className="cp-programs">
              {data.programs.map((p) => (
                <li key={p.id}>
                  <Link to={`/programs/${p.id}`}>
                    <strong>{p.title || `${roleName(p.roleId)} tribe`}</strong>
                    <small>{day(p.startDate)} to {day(p.endDate)}</small>
                    <span className="cp-chip">{p.state === 'enrolled' && data.today > p.endDate ? 'Ended' : STATUS[p.state]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="cp-muted">No programs yet. Stay tuned for the next {mentorship.name}.</p>
          )}
        </section>
      </div>

    </CampusShell>
  )
}
