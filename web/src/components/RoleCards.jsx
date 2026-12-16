import { mascotFor } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { useSession } from '../lib/session'
import './discovery.css'

/** The six roles (or `only` these, in that order). The one place a role is read about and picked. */
export default function RoleCards({ current = '', picked = '', only, tag, why, action }) {
  const { pack } = useSession()
  return (
    <ul className="dv-role-grid">
      {(only ? only.map((id) => ROLES.find((r) => r.id === id)) : ROLES).map((role) => {
        const skills = Object.values(pack?.roleMap || {}).find((r) => r.id === role.id)?.skills || []
        const note = tag?.(role.id)
        return (
          <li key={role.id} className={`dv-role r-${role.id}${(picked || current) === role.id ? ' is-on' : ''}`}>
            <div className="dv-role-top">
              <span className="dv-role-av">
                <img src={mascotFor(role.id)} alt="" width="72" height="72" loading="lazy" />
              </span>
              <div>
                <h3>{role.name}</h3>
                <p className="dv-type">
                  <b>{role.type[0]}</b> {role.type}
                </p>
                {note && <p className="dv-tag">{note}</p>}
              </div>
            </div>
            <p className="dv-what">{role.text}</p>
            {why?.(role.id) && <p className="dv-why">{why(role.id)}</p>}
            <div className="dv-jobs">
              <h4>Jobs it can lead to</h4>
              <ul>
                {role.jobs.map((job) => (
                  <li key={job}>{job}</li>
                ))}
              </ul>
              {skills.length > 0 && (
                <>
                  <h4>Skills you’ll need</h4>
                  <ul>
                    {skills.map((skill) => (
                      <li key={skill}>{skill}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div className="dv-role-act">{action(role)}</div>
          </li>
        )
      })}
    </ul>
  )
}
