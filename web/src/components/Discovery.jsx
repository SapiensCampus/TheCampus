import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { avatarForRole } from '../lib/roleAvatars'
import { ROLES } from '../lib/roles'
import { useSession } from '../lib/session'
import NavBar from '../screens/landing/NavBar'
import { Arrow } from '../screens/landing/icons'
import { Journey, MentorshipFaq, useMentorship } from './Mentorship'
import '../screens/landing/landing.css'
import './discovery.css'

/** Self-discovery page: why it matters, the six roles and how it works. Uses the landing page's look. */

const CIRCLES = [
  { fill: 'var(--t-peach)', cx: 280, cy: 155, x: 280, y: 70, lines: ['What you', 'love'] },
  { fill: 'var(--t-sky)', cx: 160, cy: 272, x: 78, y: 244, lines: ['What', 'you’re', 'good at'] },
  { fill: 'var(--t-mint)', cx: 400, cy: 272, x: 482, y: 244, lines: ['What the', 'world', 'needs'] },
  { fill: '#ffc4dd', cx: 280, cy: 389, x: 280, y: 450, lines: ['What you can', 'be paid for'] },
]

// section links in the nav lead back to the landing page, which scrolls to the section
function HomeSection({ to, className, children }) {
  return (
    <Link to={`/?s=${to}`} className={className}>
      {children}
    </Link>
  )
}

/** The next step after reading: the quiz, or straight to picking a role. */
function Next({ dark = false }) {
  const { goDiscover } = useSession()
  return (
    <div className="dv-next">
      <button type="button" className="ln-btn yellow" onClick={() => goDiscover(true)}>
        Find your role: take the quiz <Arrow />
      </button>
      <button type="button" className={`ln-btn ${dark ? 'ghost' : 'light'}`} onClick={() => goDiscover(false)}>
        I already know my role
      </button>
    </div>
  )
}

function Ikigai() {
  return (
    <svg
      className="dv-venn"
      viewBox="0 0 560 544"
      role="img"
      aria-label="Ikigai: your purpose is where what you love, what you are good at, what the world needs and what you can be paid for overlap."
    >
      {CIRCLES.map((c) => (
        <circle key={c.cx + '-' + c.cy} cx={c.cx} cy={c.cy} r="150" fill={c.fill} />
      ))}
      {CIRCLES.map((c) => (
        <circle key={'o' + c.cx + '-' + c.cy} className="ring" cx={c.cx} cy={c.cy} r="150" />
      ))}
      {CIRCLES.map((c) => (
        <text key={'t' + c.cx + '-' + c.cy} x={c.x} y={c.y}>
          {c.lines.map((line, i) => (
            <tspan key={line} x={c.x} dy={i ? '1.25em' : 0}>
              {line}
            </tspan>
          ))}
        </text>
      ))}
      <circle className="core" cx="280" cy="272" r="68" />
      <text className="core-name" x="280" y="278">Ikigai</text>
      <text className="core-note" x="280" y="304">purpose</text>
    </svg>
  )
}

export default function Discovery() {
  const mentorship = useMentorship()
  const { goDiscover, goLogin, user, profile, go, homeFor } = useSession()
  const signedIn = Boolean(user && profile)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="ln dv">
      <NavBar
        SectionLink={HomeSection}
        signedIn={signedIn}
        join={() => (signedIn ? go(homeFor(profile)) : goDiscover(true))}
        joinLabel={signedIn ? 'Go to my campus' : 'Take the quiz'}
        goLogin={goLogin}
      />

      <main>
        <section className="dv-hero" aria-labelledby="why-h">
          <div className="ln-wrap dv-hero-in">
            <div>
              <h1 id="why-h">
                Why <span className="ln-hand-em ln-tagword ln-tagword--y">self-discovery?</span>
              </h1>
              <p className="dv-lead">
                Many students pick a path by <mark>default</mark>: a popular course, a friend’s choice, a family guess.
                Not by <mark className="fit">fit</mark>. Self-discovery helps you choose on purpose.
              </p>
            </div>
            <img className="dv-lufy" src="/lufy-standing.webp" alt="" />
          </div>

          <div className="ln-wrap">
            <div className="dv-panel">
              <Ikigai />
              <div className="dv-panel-text">
                <h2>Purpose is where four things meet</h2>
                <p>
                  Ikigai is a Japanese idea of a life worth waking up for. It is not a job title. It is the overlap of
                  what you love, what you are good at, what the world needs and what you can be paid for.
                </p>
                <p className="dv-note">Hard to see all four at 18? Start with your interests. That is where RIASEC helps.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="ln-sec dv-roles" aria-labelledby="roles-h">
          <div className="ln-wrap">
            <div className="ln-sec-head">
              <h2 id="roles-h">
                The <span className="ln-hand-em ln-tagword">six roles</span> of SapiensCampus
              </h2>
              <p className="ln-lead">
                RIASEC, also called Holland Codes, is a standard for career interests. Psychologist John Holland created
                it, and career guidance uses it worldwide. Each of our roles matches one of its six types.
              </p>
            </div>
            <ul className="dv-role-grid">
              {ROLES.map((role) => {
                const animal = avatarForRole(role.id)?.animal?.toLowerCase()
                return (
                  <li key={role.id} className={`dv-role r-${role.id}`}>
                    <div className="dv-role-top">
                      <span className="dv-role-av">
                        <img src={`/mascots/${role.id}-${animal}.webp`} alt="" width="72" height="72" loading="lazy" />
                      </span>
                      <div>
                        <h3>{role.name}</h3>
                        <p className="dv-type">
                          <b>{role.type[0]}</b> {role.type}
                        </p>
                      </div>
                    </div>
                    <p className="dv-what">{role.text}</p>
                    <div className="dv-jobs">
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
            <p className="dv-fine">
              Paths to explore as of 2026, not job guarantees. Some, like forward deployed engineer or AI red teamer,
              usually need experience first.
            </p>
            <Next />
          </div>
        </section>

        <section className="ln-sec dv-way" aria-labelledby="way-h">
          <div className="ln-wrap">
            <div className="ln-sec-head">
              <h2 id="way-h">
                How <span className="ln-hand-em ln-tagword ln-tagword--y">{mentorship.name}</span> works
              </h2>
              <p className="ln-lead">{mentorship.tagline}</p>
            </div>
            <Journey />
            <h3 className="dv-faq-h">Before you sign up</h3>
            <MentorshipFaq />
            <Next dark />
          </div>
        </section>
      </main>

      <footer className="dv-foot">
        <div className="ln-wrap dv-foot-in">
          <Link to="/" className="dv-foot-logo">
            <img src="/lufy-icon.webp" alt="" width="28" height="28" />
            SapiensCampus
          </Link>
          <span>Explore. Evelve. Engineer.</span>
        </div>
      </footer>
    </div>
  )
}
