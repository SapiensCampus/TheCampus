import { useEffect } from 'react'
import { avatarForRole } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { useSession } from '../lib/session'
import { Footer, Header } from './Chrome'

/** Self-discovery page: why it matters, the six roles and how it works. */

const STEPS = [
  'Pick a role, or take the quiz',
  'See your interest mix',
  'Meet your role mascot',
  'Join a 4-week mentorship',
  'Work towards your ikigai',
]

const CIRCLES = [
  { fill: 'var(--peach)', cx: 280, cy: 155, x: 280, y: 70, lines: ['What you', 'love'] },
  { fill: 'var(--sky)', cx: 160, cy: 272, x: 78, y: 244, lines: ['What', 'you’re', 'good at'] },
  { fill: 'var(--mint)', cx: 400, cy: 272, x: 482, y: 244, lines: ['What the', 'world', 'needs'] },
  { fill: 'var(--lilac)', cx: 280, cy: 389, x: 280, y: 450, lines: ['What you can', 'be paid for'] },
]

/** The next step after reading: the quiz, or straight to picking a role. */
function Next() {
  const { goDiscover } = useSession()
  return (
    <div className="hero-actions about-next">
      <button type="button" className="btn dark lg" onClick={() => goDiscover(true)}>
        Find your role: take the quiz →
      </button>
      <button type="button" className="btn lg" onClick={() => goDiscover(false)}>
        I already know my role
      </button>
    </div>
  )
}

function Ikigai() {
  return (
    <svg
      className="about-venn"
      viewBox="0 0 560 544"
      role="img"
      aria-label="Ikigai: your purpose is where what you love, what you are good at, what the world needs and what you can be paid for overlap."
    >
      {CIRCLES.map((c) => (
        <circle key={c.fill} cx={c.cx} cy={c.cy} r="150" fill={c.fill} />
      ))}
      {CIRCLES.map((c) => (
        <text key={c.fill} x={c.x} y={c.y}>
          {c.lines.map((line, i) => (
            <tspan key={line} x={c.x} dy={i ? '1.25em' : 0}>
              {line}
            </tspan>
          ))}
        </text>
      ))}
      <circle className="core" cx="280" cy="272" r="68" />
      <text className="core-name" x="280" y="276">Ikigai</text>
      <text className="core-note" x="280" y="302">purpose</text>
    </svg>
  )
}

export default function Discovery() {
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <>
      <Header />
      <section className="about about-why" aria-labelledby="why-h">
        <div className="wrap">
          <div className="about-head">
            <div>
              <h1 id="why-h">
                Why <span className="hl ink">self-discovery?</span>
              </h1>
              <p className="about-lead">
                Many students pick a path by <mark>default</mark>: a popular course, a friend’s choice, a family guess. Not
                by <mark>fit</mark>. Self-discovery helps you choose on purpose.
              </p>
            </div>
            <img src="/lufy-standing.webp" alt="" loading="lazy" />
          </div>

          <div className="about-panel">
            <Ikigai />
            <div>
              <h3>Purpose is where four things meet</h3>
              <p>
                Ikigai is a Japanese idea of a life worth waking up for. It is not a job title. It is the overlap of what
                you love, what you are good at, what the world needs and what you can be paid for.
              </p>
              <p className="about-note">
                Hard to see all four at 18? Start with your interests. That is where RIASEC helps.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="about" aria-labelledby="roles-h">
        <div className="wrap">
          <h2 id="roles-h">
            The <span className="hl">six roles</span> of Sapiens Campus
          </h2>
          <p className="about-lead">
            RIASEC, also called Holland Codes, is a standard for career interests. Psychologist John Holland created it, and
            career guidance uses it worldwide. Each of our roles matches one of its six types.
          </p>
          <ul className="about-roles">
            {ROLES.map((role) => {
              const avatar = avatarForRole(role.id)
              return (
                <li key={role.id} className={`about-role ${role.id}`}>
                  <div className="top">
                    <img src={avatar.src} alt="" width="84" height="84" loading="lazy" />
                    <div>
                      <h3>{role.name}</h3>
                      <p className="type">
                        <b>{role.type[0]}</b> {role.type}
                      </p>
                    </div>
                    <p className="what">{role.text}</p>
                  </div>
                  <div className="jobs">
                    <h4>Jobs it can lead to</h4>
                    <ul>
                      {role.jobs.map((job) => (
                        <li key={job}>{job}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="about-fine">
            Paths to explore as of 2026, not job guarantees. Some, like forward deployed engineer or AI red teamer, usually need experience first.
          </p>
          <Next />
        </div>
      </section>

      <section className="about about-way" aria-labelledby="way-h">
        <div className="wrap">
          <h2 id="way-h">How it works</h2>
          <ol className="about-steps">
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Next />
        </div>
      </section>
      <Footer />
    </>
  )
}
