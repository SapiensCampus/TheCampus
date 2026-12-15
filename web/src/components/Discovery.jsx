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
  { id: 'love', fill: '#f0505e', rim: '#ff9aa3', cx: 280, cy: 155, x: 280, y: 70, lines: ['What you', 'love'] },
  { id: 'good', fill: '#f9dc5c', rim: '#fff3b8', cx: 160, cy: 272, x: 78, y: 244, lines: ['What', 'you’re', 'good at'] },
  { id: 'needs', fill: '#35b2ea', rim: '#a3e2ff', cx: 400, cy: 272, x: 482, y: 244, lines: ['What the', 'world', 'needs'] },
  { id: 'paid', fill: '#5fc278', rim: '#b4ecc1', cx: 280, cy: 389, x: 280, y: 450, lines: ['What you can', 'be paid for'] },
]

// each neighbouring pair gets the colour the two would mix to
const LENSES = [
  { a: 'love', b: 'good', fill: '#f2733a' },
  { a: 'love', b: 'needs', fill: '#7046ad' },
  { a: 'good', b: 'paid', fill: '#9cc84a' },
  { a: 'needs', b: 'paid', fill: '#22a99c' },
]
const byId = Object.fromEntries(CIRCLES.map((c) => [c.id, c]))

// sparkles round the bright core: [x, y, size]
const SPARKS = [
  [232, 214, 2.2], [318, 206, 1.8], [252, 182, 1.4], [306, 238, 2.4], [214, 262, 1.6], [350, 262, 2],
  [240, 318, 2], [324, 326, 1.6], [272, 350, 1.4], [298, 196, 1.2], [200, 296, 1.2], [364, 298, 1.4],
  [262, 230, 1.6], [330, 290, 1.2], [226, 340, 1.2], [288, 168, 1.8],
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

// the six campus types round Lufy: they fly in, settle into a ring and turn slowly
const TYPES = [
  { src: '/mascots/hackers-fox.webp', tone: '#ffb347' },
  { src: '/mascots/creators-peacock.webp', tone: '#b8f0a6' },
  { src: '/mascots/connectors-dolphin.webp', tone: '#9ed8ff' },
  { src: '/mascots/leaders-wolf.webp', tone: '#ff9ec4' },
  { src: '/mascots/planners-spider.webp', tone: '#e6f07a' },
  { src: '/mascots/builders-beaver.webp', tone: '#ffc59e' },
]

function Cluster() {
  return (
    <div className="dv-cluster" aria-hidden="true">
      <div className="dv-cluster-spin">
        <span
          className="dv-bub is-core"
          style={{ '--x': 0, '--y': 0, '--tone': 'var(--yb)', '--d': '0s' }}
        >
          <span className="dv-ball">
            <img src="/mascots/codesapiens-lufy.webp" alt="" />
          </span>
        </span>
        {TYPES.map((t, i) => {
          const a = ((i * 60 - 90) * Math.PI) / 180
          return (
            <span
              key={t.src}
              className="dv-bub"
              style={{
                '--x': Math.cos(a).toFixed(3),
                '--y': Math.sin(a).toFixed(3),
                '--tone': t.tone,
                '--d': 0.12 + i * 0.09 + 's',
              }}
            >
              <span className="dv-ball">
                <img src={t.src} alt="" />
              </span>
            </span>
          )
        })}
      </div>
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
      <defs>
        {CIRCLES.map((c) => (
          <radialGradient key={c.id} id={'ik-' + c.id} cx="50%" cy="50%" r="50%">
            <stop offset="0.8" stopColor={c.fill} />
            <stop offset="0.96" stopColor={c.fill} />
            <stop offset="1" stopColor={c.rim} />
          </radialGradient>
        ))}
        <radialGradient id="ik-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.28" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ik-ray" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {CIRCLES.map((c) => (
          <clipPath key={'c' + c.id} id={'ik-clip-' + c.id}>
            <circle cx={c.cx} cy={c.cy} r="150" />
          </clipPath>
        ))}
        <filter id="ik-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>

      <g className="dv-venn-discs">
        {CIRCLES.map((c) => (
          <circle key={c.id} cx={c.cx} cy={c.cy} r="150" fill={'url(#ik-' + c.id + ')'} />
        ))}
        {LENSES.map((l) => (
          <circle
            key={l.a + l.b}
            cx={byId[l.b].cx}
            cy={byId[l.b].cy}
            r="150"
            fill={l.fill}
            clipPath={'url(#ik-clip-' + l.a + ')'}
          />
        ))}
      </g>
      {CIRCLES.map((c) => (
        <circle key={'s' + c.id} className="sheen" cx={c.cx} cy={c.cy} r="146" />
      ))}

      <g className="dv-venn-core">
        <circle className="glow" cx="280" cy="272" r="120" fill="url(#ik-glow)" />
        <g className="rays" filter="url(#ik-soft)">
          <rect x="130" y="270" width="300" height="4" rx="2" fill="url(#ik-ray)" />
          <rect x="130" y="270" width="300" height="4" rx="2" fill="url(#ik-ray)" transform="rotate(90 280 272)" />
          <rect x="190" y="271" width="180" height="2" rx="1" fill="url(#ik-ray)" transform="rotate(45 280 272)" opacity="0.6" />
          <rect x="190" y="271" width="180" height="2" rx="1" fill="url(#ik-ray)" transform="rotate(-45 280 272)" opacity="0.6" />
        </g>
        {SPARKS.map(([x, y, r], i) => (
          <circle key={i} className="spark" cx={x} cy={y} r={r} style={{ animationDelay: (i % 6) * 0.45 + 's' }} />
        ))}
      </g>

      {CIRCLES.map((c) => (
        <text key={'t' + c.id} x={c.x} y={c.y}>
          {c.lines.map((line, i) => (
            <tspan key={line} x={c.x} dy={i ? '1.25em' : 0}>
              {line}
            </tspan>
          ))}
        </text>
      ))}
      <text className="core-name" x="280" y="278">Ikigai</text>
      <text className="core-note" x="280" y="302">purpose</text>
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
            <Cluster />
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
