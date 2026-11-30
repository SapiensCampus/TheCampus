import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { ROLES } from '../lib/roles'

// Shown until the role's tribe is open and its real goals arrive.
const OUTLINE = ['Foundation goal', 'Second foundation goal', 'Mentored goal', 'Final portfolio piece']
const HELD = ['applied', 'waiting', 'enrolled']

/** What the student's role is, how they learn it and where it leads. Folds up once they've applied. */
export default function RoleBrief({ roleId, skills = [], data }) {
  const role = ROLES.find((r) => r.id === roleId)
  if (!role) return null
  const mine = (data?.programs || []).filter((p) => p.roleId === roleId && data.today <= p.endDate)
  const held = mine.find((p) => HELD.includes(p.state))
  const open = held ? null : mine.findLast((p) => p.state === 'open') // newest first, so the last starts soonest
  const goals = (held || open)?.goals
  const weeks = goals?.length ? goals : OUTLINE

  return (
    <section className={`about-role role-brief ${role.id}`} aria-labelledby="role-brief-h">
      <div className="top">
        <h2 id="role-brief-h">About {role.name}</h2>
        <p>{role.text}</p>
        <p><strong>{role.type}:</strong> {role.likes}.</p>
      </div>
      {skills.length > 0 && (
        <div className="jobs">
          <h4>Skills you’ll build</h4>
          <ul>{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
        </div>
      )}
      <details open={!held}>
        <summary>How you’ll learn</summary>
        <p>{role.train}</p>
        <p>Weeks 1 and 2 are at your own pace, reviewed by our team. Get both approved on time to earn a mentor for weeks 3 and 4.</p>
        <ol>
          {weeks.map((goal, i) => (
            <Fragment key={i}>
              {i === 2 && <li className="mentor-gate">Mentor joins</li>}
              <li><b>Week {i + 1}</b> {goal}</li>
            </Fragment>
          ))}
        </ol>
      </details>
      <details open={!held}>
        <summary>Where it leads</summary>
        <p>{role.careers}</p>
        <div className="jobs">
          <ul>{role.jobs.map((job) => <li key={job}>{job}</li>)}</ul>
        </div>
      </details>
      {open && (
        <Link className="btn dark lg block" to={`/programs/${open.id}`}>
          Apply to {open.title || 'the program'}{'\u00a0'}→
        </Link>
      )}
    </section>
  )
}
