import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSession } from '../lib/session'
import VoteBanner from '../components/VoteBanner'
import WhatWeDo from '../components/WhatWeDo'
import LufyRunner from './landing/LufyRunner'
import TypeGarden from './landing/TypeGarden'
import RoleWord from './landing/RoleWord'
import NavBar from './landing/NavBar'
import { Arrow, ArrowUpRight, Instagram, Linkedin, Sparkle } from './landing/icons'
import {
  BRANDS, JOB_FAIRS, MEETUPS, PRODUCTS, SOCIALS, STORIES, TEAM, deck,
} from './landing/data'
import './landing/landing.css'

const NAV = [
  ['What we do', 'what-we-do'],
  ['Events', 'done'],
  ['Products', 'products'],
  ['Team', 'team'],
]

const TICKER = ['Join the campus', 'Explore', 'Evelve', 'Engineer', 'Meet every month', 'Build with friends']

// In-page links scroll by hand, so the address stays the same.
function jumpTo(e, id) {
  e.preventDefault()
  const el = document.getElementById(id)
  if (!el) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  el.focus({ preventScroll: true })
}

function SectionLink({ to, className, children }) {
  return (
    <a href={`/?s=${to}`} className={className} onClick={(e) => jumpTo(e, to)}>
      {children}
    </a>
  )
}

function Carousel({ label, children, className = '' }) {
  const track = useRef(null)
  const move = (dir) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
  }
  return (
    <div className={`ln-carousel ${className}`}>
      <div className="ln-carousel-ctrl">
        <button type="button" className="ln-round" onClick={() => move(-1)} aria-label={`Previous ${label}`}>
          <Arrow dir="left" />
        </button>
        <button type="button" className="ln-round" onClick={() => move(1)} aria-label={`Next ${label}`}>
          <Arrow />
        </button>
      </div>
      <ul className="ln-track" ref={track} aria-label={label}>
        {children}
      </ul>
    </div>
  )
}

// Team cards hang from one string that scrolls sideways.
function TeamLine({ members }) {
  const line = useRef(null)
  const row = useRef(null)

  // the cards swing on a spring when the string moves: sideways scroll mostly, page scroll a little
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = line.current
    let a = 0, v = 0, raf = 0, lastX = el.scrollLeft, lastY = window.scrollY, last = 0
    const step = (t) => {
      const dt = last ? Math.min((t - last) / 1000, 1 / 30) : 1 / 60
      last = t
      v += (-90 * a - 7 * v) * dt
      a += v * dt
      a = Math.max(-6, Math.min(6, a))
      row.current?.style.setProperty('--swing', a.toFixed(3))
      if (Math.abs(a) > 0.02 || Math.abs(v) > 0.02) raf = requestAnimationFrame(step)
      else { a = 0; v = 0; raf = 0; last = 0; row.current?.style.setProperty('--swing', '0') }
    }
    const kick = (impulse) => {
      v += impulse
      if (!raf) raf = requestAnimationFrame(step)
    }
    const onLine = () => { const dx = el.scrollLeft - lastX; lastX = el.scrollLeft; kick(-dx * 0.5) }
    const onPage = () => {
      const dy = window.scrollY - lastY
      lastY = window.scrollY
      const r = el.getBoundingClientRect()
      if (r.bottom > 0 && r.top < window.innerHeight) kick(-dy * 0.15)
    }
    el.addEventListener('scroll', onLine, { passive: true })
    window.addEventListener('scroll', onPage, { passive: true })
    return () => { el.removeEventListener('scroll', onLine); window.removeEventListener('scroll', onPage); cancelAnimationFrame(raf) }
  }, [])
  const move = (dir) => {
    const el = line.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.75, behavior: 'smooth' })
  }
  return (
    <div className="tm">
      <div className="ln-carousel-ctrl tm-ctrl">
        <button type="button" className="ln-round" onClick={() => move(-1)} aria-label="Previous team members">
          <Arrow dir="left" />
        </button>
        <button type="button" className="ln-round" onClick={() => move(1)} aria-label="Next team members">
          <Arrow />
        </button>
      </div>
      <div className="tm-line" ref={line}>
        <div className="tm-track">
          <svg className="tm-string" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0,8 L100,8" />
          </svg>
          <ul className="tm-row" aria-label="Team" ref={row}>
            {members.map((m, i) => {
              return (
                <li
                  key={m.name}
                  className={`tm-col t-${m.tone}`}
                  style={{
                    '--anchor': '8px',
                    '--drop': '36px',
                    '--tilt': `${[-1.2, 0.8, -0.5, 1, -0.8, 0.5, -1, 0.7][i % 8]}deg`,
                    '--m': [1, 0.85, 1.1, 0.9, 1.05, 0.8, 1, 0.92][i % 8],
                    '--i': i,
                  }}
                >
                  <div className="tm-hang">
                    <span className="tm-thread" aria-hidden="true" />
                    <span className="tm-clip" aria-hidden="true" />
                    <article className="tm-card">
                      <p className="tm-meta">
                        <span>Sapiens · team</span>
                        <span>#{String(i + 1).padStart(2, '0')}</span>
                      </p>
                      <div className="tm-photo">
                        <img src={m.photo} alt="" loading="lazy" style={m.pos ? { objectPosition: m.pos } : undefined} />
                      </div>
                      <h3>{m.name}</h3>
                      <p className="tm-role">{m.role}</p>
                    </article>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  const { go, goLogin, goJoin, user, profile, homeFor } = useSession()
  const signedIn = Boolean(user && profile)
  const join = () => (signedIn ? go(homeFor(profile)) : goJoin())
  const joinLabel = signedIn ? 'Go to my campus' : 'Join the campus'

  // other pages link here as /?s=<section id>; scroll to that section once the page has drawn
  const { search } = useLocation()
  useEffect(() => {
    const id = new URLSearchParams(search).get('s')
    if (!id) return undefined
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60)
    return () => clearTimeout(t)
  }, [search])

  return (
    <div className="ln">
      <SectionLink to="main" className="ln-skip">Skip to content</SectionLink>

      <NavBar SectionLink={SectionLink} signedIn={signedIn} join={join} joinLabel={joinLabel} goLogin={goLogin} />
      <VoteBanner />

      <main id="main" tabIndex={-1}>
        {/* ——— 1. Hero: headline in the middle, stickers all round it ——— */}
        <section className="sd-hero" aria-labelledby="hero-h">
          <div className="sd-copy">
            <h1 id="hero-h">
              <span className="hw" style={{ '--d': 0 }}>Find</span>{' '}
              <span className="hw" style={{ '--d': 1 }}>your</span>{' '}
              <span className="hw" style={{ '--d': 2 }}><RoleWord /></span>
              <br />
              <span className="hw" style={{ '--d': 3 }}>beyond</span>{' '}
              <span className="hw" style={{ '--d': 4 }}>college.</span>
            </h1>
            <p className="sd-sub hp-late">
              Tamil Nadu’s student-run, inter-college community. Meetups, mentors and buildathons with
              students from every campus.
            </p>
            <div className="nb-cta hp-late">
              <button type="button" className="nb-btn yellow" onClick={join}>
                {joinLabel} <Arrow />
              </button>
              <SectionLink to="what-we-do" className="nb-btn">
                See what we do
              </SectionLink>
            </div>
          </div>
        </section>

        {/* meetup prints resting on the ribbon */}
        <ul className="hp-row" aria-label="Recent meetups">
          {MEETUPS.slice(0, 6).map((m, i) => (
            <li
              key={m.name}
              className="hp-card"
              style={{ '--i': i, '--t': `${[-9, -5, -1.5, 1.5, 5, 9][i]}deg`, '--y': `${[10, 4, 0, 0, 4, 10][i]}px` }}
            >
              <img src={m.img} alt={`${m.name}, ${m.when}`} loading="eager" />
              {(i === 0 || i === 5) && (
                <span className={`hp-tag hp-tag--${i ? 'r' : 'l'}`} aria-hidden="true">{m.name}</span>
              )}
            </li>
          ))}
        </ul>

        <div className="ln-ticker" aria-hidden="true">
          <div className="ln-ticker-run">
            {[0, 1].map((k) => (
              <span key={k}>
                {TICKER.map((t) => (
                  <span key={t}>
                    {t}
                    <Sparkle className="ln-ticker-star" />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* ——— 2. Stories ——— */}
        <section className="ln-sec ln-stories" aria-labelledby="stories-h">
          <div className="ln-wrap">
            <div className="ln-sec-head">
              <h2 id="stories-h">
                Sapiens, all over <span className="ln-hand-em ln-tagword">Tamil Nadu.</span>
              </h2>
              <p className="ln-sr">They came to a meetup once. Here’s where they are now.</p>
              <div className="ln-seal" aria-hidden="true">
                <svg viewBox="0 0 200 200">
                  <defs>
                    <path id="ln-ring" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0" />
                  </defs>
                  <text>
                    <textPath href="#ln-ring" textLength="462" lengthAdjust="spacing">ONE MEETUP ✦ MANY PATHS ✦ ALL SAPIENS ✦</textPath>
                  </text>
                </svg>
                <img src="/lufy-icon.webp" alt="" />
              </div>
            </div>
            <Carousel label="stories">
              {STORIES.map((s) => (
                <li key={s.name} className={`ln-story t-${s.tone}`}>
                  <img src={s.photo} alt="" width="88" height="88" loading="lazy" />
                  <h3>{s.name}</h3>
                  <dl>
                    <div>
                      <dt>Started at</dt>
                      <dd>{s.from}</dd>
                    </div>
                    <div>
                      <dt>Now</dt>
                      <dd>{s.now}</dd>
                    </div>
                  </dl>
                  <a href={s.url} target="_blank" rel="noreferrer" className="ln-story-link">
                    {s.name.split(' ')[0]} on LinkedIn <ArrowUpRight />
                  </a>
                </li>
              ))}
              <li className="ln-story ln-story-next">
                <p className="ln-hand">your story here</p>
                <h3>Next could be you.</h3>
                <p>Come to one meetup and see where it takes you.</p>
                <button type="button" className="nb-btn yellow sm" onClick={join}>
                  {joinLabel}
                </button>
              </li>
            </Carousel>
          </div>
        </section>

        {/* ——— 3. What we do ——— */}
        <div id="what-we-do" tabIndex={-1}>
          <WhatWeDo />
        </div>

        {/* ——— 4. What we've done ——— */}
        <section id="done" tabIndex={-1} className="ln-sec ln-done" aria-labelledby="done-h">
          <div className="ln-wrap">
            <div className="ln-sec-head">
              <h2 id="done-h">
                What we’ve done <span className="ln-hand-em ln-tagword ln-tagword--y">so far.</span>
              </h2>
              <p className="ln-stat">
                <b>20+</b>
                <span>events since 2023, from monthly meetups to job fairs</span>
              </p>
            </div>
            <div className="ev-grid">
              {/* the latest meetup, big */}
              <article className="ev-feature">
                <div className="ev-photo">
                  <img src={MEETUPS[0].img} alt={`${MEETUPS[0].name}, ${MEETUPS[0].when}`} loading="lazy" />
                  <span className="ev-chip ev-chip--date">{MEETUPS[0].when}</span>
                  <span className="ev-chip ev-chip--new">Latest</span>
                </div>
                <div className="ev-feature-text">
                  <h3>{MEETUPS[0].name}</h3>
                  <p>{MEETUPS[0].where}</p>
                </div>
              </article>

              <div className="ev-side">
                <div className="ev-list">
                  <h3>Before that</h3>
                  <ul>
                    {MEETUPS.slice(1, 4).map((m) => (
                      <li key={m.name}>
                        <img src={m.img} alt="" width="64" height="64" loading="lazy" />
                        <div>
                          <p className="ln-when">{m.when}</p>
                          <p className="ln-mname">{m.name}</p>
                          <p className="ln-where">{m.where}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="ev-fairs">
                  <h3>Job fairs and drives</h3>
                  <ul>
                    {JOB_FAIRS.map((f, i) => (
                      <li key={f.name} style={{ '--i': i }}>{f.name}</li>
                    ))}
                  </ul>
                  {/* TODO: dates and outcomes per fair, from JOB_FAIRS notes */}
                  <p className="ev-note">Dates and outcomes coming soon.</p>
                  <Link to="/activities" className="ln-btn yellow">
                    See every activity <Arrow />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ——— 5. Products ——— */}
        <section id="products" tabIndex={-1} className="ln-sec ln-products" aria-labelledby="products-h">
          <div className="ln-wrap">
            <div className="ln-sec-head">
              <h2 id="products-h">
                Built by sapiens, <span className="ln-hand-em">for sapiens.</span>
              </h2>
              <p className="ln-lead">Our product marketplace starts with two apps. More are on the way.</p>
            </div>
            <ul className="ln-prod-grid">
              {PRODUCTS.map((p) => (
                <li key={p.id} className={`ln-prod ${p.id}`}>
                  <div className="ln-prod-art" aria-hidden="true">
                    {p.id === 'eventsapiens' ? (
                      <img className="ln-laptop" src="/products/eventsapiens-laptop.webp" alt="" loading="lazy" />
                    ) : (
                      <img className="ln-phone" src="/products/collegesapien-phone.webp?v=2" alt="" loading="lazy" />
                    )}
                  </div>
                  <h3>{p.name}</h3>
                  {p.text ? <p>{p.text}</p> : <p className="ln-todo">Details coming soon</p>}
                  {p.url && (
                    <a className="ln-btn light sm" href={p.url} target="_blank" rel="noreferrer">
                      Open {p.url.replace('https://', '')} <ArrowUpRight />
                    </a>
                  )}
                </li>
              ))}
              <li className="ln-prod ln-prod-next">
                <p className="ln-hand">slot open</p>
                <h3>Your app, next.</h3>
                <p>Got an idea? Build it with the community and launch it here.</p>
                <SectionLink to="what-we-do" className="ln-btn light sm">
                  See product dev
                </SectionLink>
              </li>
            </ul>
          </div>
        </section>

        {/* ——— 6. Brands ——— */}
        <section className="ln-sec ln-brands" aria-labelledby="brands-h">
          <div className="ln-wrap">
            <div className="ln-sec-head">
              <h2 id="brands-h">Brands we’ve worked with.</h2>
              <a className="ln-btn" href={deck} download="Sapiens-Campus-Sponsorship-Deck-2026.pdf">
                Get the sponsorship deck
              </a>
            </div>
            <div className="ln-brand-groups">
              {Object.entries(BRANDS).map(([group, list]) => (
                <div key={group} className="ln-brand-group">
                  <h3>{group}</h3>
                  <ul>
                    {list.map((b) => {
                      const inner = b.logo ? <img src={b.logo} alt={b.name} loading="lazy" /> : <span>{b.name}</span>
                      return (
                        <li key={b.name}>
                          {b.url ? (
                            <a href={b.url} target="_blank" rel="noreferrer" aria-label={b.logo ? b.name : undefined}>
                              {inner}
                            </a>
                          ) : (
                            <div>{inner}</div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ——— 7. Team ——— */}
        <section id="team" tabIndex={-1} className="ln-sec ln-team" aria-labelledby="team-h">
          <div className="ln-wrap">
            <div className="ln-sec-head">
              <h2 id="team-h">
                The team <span className="ln-hand-em ln-tagword ln-tagword--pink">behind it.</span>
              </h2>
              <p className="ln-lead">Students running it for students, alongside their own classes.</p>
            </div>
            <TeamLine members={TEAM} />
          </div>
        </section>
      </main>

      {/* ——— 8. Footer ——— */}
      <footer className="ln-foot">
        <div className="ln-wrap">
          <div className="ln-foot-top">
            <div className="ln-foot-join">
              <h2>
                Come say <span className="ln-hand-em">hi.</span>
              </h2>
              <p>Follow along, then come to the next meetup.</p>
              <div className="ln-foot-cta">
                <button type="button" className="ln-btn yellow" onClick={join}>
                  {joinLabel} <Arrow />
                </button>
                {/* TODO: show "Join the chat" once SOCIALS.chat has a link. */}
                {SOCIALS.chat && (
                  <a className="ln-btn ghost" href={SOCIALS.chat} target="_blank" rel="noreferrer">
                    Join the chat
                  </a>
                )}
              </div>
              <ul className="ln-socials">
                <li>
                  <a href={SOCIALS.instagram} target="_blank" rel="noreferrer" aria-label="SapiensCampus on Instagram">
                    <Instagram />
                  </a>
                </li>
                <li>
                  <a href={SOCIALS.linkedin} target="_blank" rel="noreferrer" aria-label="SapiensCampus on LinkedIn">
                    <Linkedin />
                  </a>
                </li>
              </ul>
            </div>
            <LufyRunner />
          </div>

          <div className="ln-foot-links">
            <div>
              <h3>Explore</h3>
              <ul>
                {NAV.map(([label, href]) => (
                  <li key={href}>
                    <SectionLink to={href}>{label}</SectionLink>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Community</h3>
              <ul>
                <li><a href={SOCIALS.instagram} target="_blank" rel="noreferrer">Instagram</a></li>
                <li><a href={SOCIALS.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
                <li><a href="https://eventsapiens.tech" target="_blank" rel="noreferrer">EventSapiens</a></li>
              </ul>
            </div>
            <div>
              <h3>More</h3>
              <ul>
                <li><Link to="/activities">All activities</Link></li>
                <li><a href={deck} download="Sapiens-Campus-Sponsorship-Deck-2026.pdf">Sponsorship deck</a></li>
                {!signedIn && (
                  <li>
                    <button type="button" onClick={goLogin}>Log in</button>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <p className="ln-legal">© 2026 SapiensCampus · Student-run, non-profit, since 2023 · <Link to="/privacy">Privacy Policy</Link> · <Link to="/terms">Terms and Conditions</Link></p>
        </div>

        {/* bottom of the page: type and a garden grows out of the letters */}
        <TypeGarden />
      </footer>
    </div>
  )
}
