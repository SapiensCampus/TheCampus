import { useSession } from '../lib/session'
import { Footer, Header } from '../components/Chrome'
import january from '../../Explore/assets/meetups/january-meetup.jpg'
import february from '../../Explore/assets/meetups/february-meetup.jpg'
import march from '../../Explore/assets/meetups/march-meetup.jpg'
import april from '../../Explore/assets/meetups/april-meetup.jpg'
import may from '../../Explore/assets/meetups/may-meetup.jpg'
import june from '../../Explore/assets/meetups/june-meetup.jpg'
import justin from '../assets/alumni/justin.jpg'
import keerthana from '../assets/alumni/keerthana.jpg'
import mahaveer from '../assets/alumni/mahaveer.jpg'
import koushik from '../assets/alumni/koushik.jpg'

// Figures: followers from the community team; events and colleges as shown on codesapiens.in.
const STATS = [
  ['3500+', 'Followers'],
  ['50+', 'Colleges'],
  ['20+', 'Events'],
]

const MOTTO = [
  ['Explore', 'Network beyond your campus and explore knowledge you won’t find in a classroom.'],
  ['Evelve', 'Discover who you are, and evelve into a better version of yourself.'],
  ['Engineer', 'Build real projects and showcase what you create to the community.'],
]

// Newest first. Source: codesapiens.in/events.html
const EVENTS = [
  { img: june, when: 'June 2026', name: 'Alumni Meetup', text: 'Alumni and students together at M2P.' },
  { img: may, when: 'May 2026', name: 'Summer Fest 2026', text: 'With Namma Flutter, Nexora and Google Student Ambassadors.' },
  { img: april, when: 'April 2026', name: 'TamilPreneur collab', text: 'Gathered in person at ONE M2P.' },
  { img: march, when: 'March 2026', name: 'March Meetup', text: 'A SheBuilds collaboration at Mako IT Labs.' },
  { img: february, when: 'February 2026', name: 'February Meetup', text: 'Free and open source, at YUNIQ.' },
  { img: january, when: 'January 2026', name: 'January Meetup', text: 'The first gathering of the year, at YUNIQ.' },
]

// Photo, college and current work from each LinkedIn profile, November 2026.
const ALUMNI = [
  { name: 'Justin Benito', photo: justin, college: 'SSN College of Engineering', now: 'Builds design-first products at Lime Green Studios', url: 'https://www.linkedin.com/in/justinbenito/' },
  { name: 'Keerthana M G', photo: keerthana, college: 'Rajalakshmi Engineering College', now: 'Backend Engineer at HappyFox', url: 'https://www.linkedin.com/in/keerthana-m-g-12ba59256/' },
  { name: 'Mahaveer A', photo: mahaveer, college: 'Panimalar Engineering College', now: 'Software Engineer at CaratLane', url: 'https://www.linkedin.com/in/mahaveer1013/' },
  { name: 'Koushik Ram', photo: koushik, college: 'Panimalar Engineering College', now: 'Product security at Logitech', url: 'https://www.linkedin.com/in/koushik-ram-118495239/' },
]

export default function Landing() {
  const { go, user, profile, homeFor } = useSession()
  const signedIn = Boolean(user && profile)
  return (
    <>
      <Header />
      <section className="hero-band">
        <div className="wrap hero">
          <div>
            <p className="eyebrow">
              <span className="star" aria-hidden="true">✳</span>
              Student-run · Non-profit · Since 2023
            </p>
            <h1>
              Tamil Nadu’s largest <span className="hl">inter-college</span> campus.
            </h1>
            <p className="hero-desc">
              SapiensCampus brings students from across colleges together to meet, share and build. By the students,{' '}
              <em>for the students.</em>
            </p>
            <dl className="stats">
              {STATS.map(([figure, label]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{figure}</dd>
                </div>
              ))}
            </dl>
            <div className="hero-actions">
              {signedIn ? (
                <button type="button" className="btn dark lg" onClick={() => go(homeFor(profile))}>
                  Go to my campus →
                </button>
              ) : (
                <button type="button" className="btn dark lg" onClick={() => go('/discover')}>
                  Discover yourself ✳
                </button>
              )}
              <a className="btn lg" href="https://www.linkedin.com/company/sapiens-campus" target="_blank" rel="noreferrer">
                Follow us
              </a>
            </div>
          </div>

          <div className="campus-visual">
            <figure className="campus-window">
              <img src={june} alt="Students and alumni together at the June 2026 Alumni Meetup" />
              <figcaption className="window-status">Alumni Meetup · June 2026 · M2P</figcaption>
            </figure>
            <div className="sticker" aria-hidden="true">
              Come as
              <br />
              you are.
              <small>✳ ✳ ✳</small>
            </div>
          </div>
        </div>
      </section>

      <section className="manifesto" aria-labelledby="motto-h">
        <div className="wrap motto">
          <h2 id="motto-h">Our motto</h2>
          <ol>
            {MOTTO.map(([word, text], i) => (
              <li key={word}>
                <span aria-hidden="true">0{i + 1}</span>
                <strong>{word}</strong>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="about" aria-labelledby="events-h">
        <div className="wrap">
          <h2 id="events-h">
            Our <span className="hl">events</span>
          </h2>
          <p className="about-lead">
            Every month we meet across campuses to learn, share project demos and network.
          </p>
          <ul className="cards events">
            {EVENTS.map((e) => (
              <li key={e.name}>
                <img src={e.img} alt="" loading="lazy" />
                <div>
                  <p className="mono">{e.when}</p>
                  <h3>{e.name}</h3>
                  <p>{e.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="about about-why" aria-labelledby="alumni-h">
        <div className="wrap">
          <h2 id="alumni-h">
            Our <span className="hl ink">alumni</span>
          </h2>
          <p className="about-lead">Sapiens who started here and kept going.</p>
          <ul className="cards alumni">
            {ALUMNI.map((a) => (
              <li key={a.name}>
                <img src={a.photo} alt="" width="96" height="96" loading="lazy" />
                <h3>{a.name}</h3>
                <p><strong>{a.now}</strong></p>
                <p>{a.college}</p>
                <a className="linkish" href={a.url} target="_blank" rel="noreferrer" aria-label={`${a.name} on LinkedIn`}>
                  LinkedIn ↗
                </a>
              </li>
            ))}
          </ul>
          <p className="more">…and 1000+ more.</p>
        </div>
      </section>

      <section className="about" aria-labelledby="self-h">
        <div className="wrap">
          <div className="about-panel self">
            <div>
              <h2 id="self-h">
                Start with <span className="hl">self-discovery</span>
              </h2>
              <p className="about-lead">
                Find out what interests you, meet your role among our six, and join a 4-week mentorship.
              </p>
              <button type="button" className="btn dark lg" onClick={() => go('/discover')}>
                Explore self-discovery →
              </button>
            </div>
            <img src="/lufy-standing.webp" alt="" loading="lazy" />
          </div>
        </div>
      </section>
      <Footer />
    </>
  )
}
