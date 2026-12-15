import './what-we-do.css'
import january from '../../Explore/assets/meetups/january-meetup.jpg'
import march from '../../Explore/assets/meetups/march-meetup.jpg'
import may from '../../Explore/assets/meetups/may-meetup.jpg'

// "What we do": the four things the community runs, as a bento of real objects.
// Copy sticks to facts already on the site and in the app.

const POLAROIDS = [
  { src: january, label: 'Jan ’26', alt: 'January 2026 meetup at YUNIQ' },
  { src: march, label: 'Mar ’26', alt: 'March 2026 meetup at Mako IT Labs' },
  { src: may, label: 'May ’26', alt: 'Summer Fest 2026' },
]

const ROLES = [
  ['builders', 'beaver'],
  ['hackers', 'fox'],
  ['creators', 'peacock'],
  ['connectors', 'dolphin'],
  ['leaders', 'wolf'],
  ['planners', 'spider'],
]

const LINEUP = [...ROLES.slice(0, 3), ['codesapiens', 'lufy'], ...ROLES.slice(3)]

// Each picture is a square around a differently shaped head (the spider is wide
// and short, the peacock tall), so each gets its own scale to look the same
// size; Lufy in the middle is drawn bigger and the row falls away to the ends.
const FIT = { builders: 1.08, hackers: 1, creators: 0.9, codesapiens: 1.05, connectors: 1, leaders: 1, planners: 1.36 }
// the spider's picture is mostly legs, so it also sits lower to put its face
// on the same line as the others
const DROP = { planners: '17%' }
const DEPTH = [1, 1.02, 1.06, 1.22, 1.06, 1.02, 1]
const LABEL = { codesapiens: 'CodeSapiens' }

const NOTES = ['idea', 'team', 'demo!']

export default function WhatWeDo() {
  return (
    <section className="wwd" aria-labelledby="wwd-h">
      <div className="wrap">
        <header className="wwd-head">
          <h2 id="wwd-h">
            Four ways to <em>show up.</em>
          </h2>
          <p className="wwd-lead">
            Everything here is run by students, for students. Come to one, or make it a habit.
          </p>
        </header>

        <ul className="wwd-bento">
          <li className="wwd-tile meetups">
            <div className="wwd-copy">
              <h3>Meetups</h3>
              <p>Talks, project demos and new friends, hosted at a different company every month.</p>
            </div>
            <span className="wwd-pill">Every month</span>
            <div className="wwd-polaroids">
              {POLAROIDS.map((p, i) => (
                <figure key={p.label} className={`wwd-polaroid p${i + 1}`}>
                  <img src={p.src} alt={p.alt} loading="lazy" />
                  <span aria-hidden="true">{p.label}</span>
                </figure>
              ))}
            </div>
            <p className="wwd-hand" aria-hidden="true">
              YUNIQ, M2P, Mako…
              <br />
              where next?
            </p>
          </li>

          <li className="wwd-tile mentorship">
            <div className="wwd-copy">
              <h3>Mentorship</h3>
              <p>Pick one of six roles, meet a mentor, send weekly goals and earn a certificate.</p>
            </div>
            <span className="wwd-pill">4 weeks</span>
            {/* the six role mascots shoulder to shoulder along the bottom edge,
                Lufy (CodeSapiens) in the middle of them */}
            <ul className="wwd-roles" aria-label="The six roles">
              {LINEUP.map(([role, animal], i) => (
                <li
                  key={role}
                  data-label={LABEL[role] || `${role[0].toUpperCase()}${role.slice(1)}`}
                  style={{ '--i': i, '--z': 4 - Math.abs(i - 3), '--s': (FIT[role] * DEPTH[i]).toFixed(3), '--y': DROP[role] || '0%' }}
                  aria-hidden={role === 'codesapiens' || undefined}
                >
                  <span className="wwd-face">
                    <img
                      src={`/mascots/${role}-${animal}.webp`}
                      alt={role === 'codesapiens' ? '' : `${role[0].toUpperCase()}${role.slice(1)}`}
                      loading="lazy"
                    />
                  </span>
                </li>
              ))}
            </ul>
          </li>

          <li className="wwd-tile buildathons">
            <div className="wwd-copy">
              <h3>Buildathons</h3>
              <p>Form a team, pick a real problem, demo what works.</p>
            </div>
            <div className="wwd-notes" aria-hidden="true">
              {NOTES.map((n, i) => (
                <span key={n} className={`wwd-note n${i + 1}`}>
                  {n}
                </span>
              ))}
            </div>
          </li>

          <li className="wwd-tile products">
            <div className="wwd-copy">
              <h3>Product dev</h3>
              <p>We build our own apps, starting with CollegeSapien and EventSapien.</p>
            </div>
            {/* App icons are stand-ins until the real CollegeSapien and EventSapien icons arrive. */}
            <div className="wwd-phone" aria-hidden="true">
              <div className="wwd-screen">
                <span className="wwd-app cs">
                  <i>cs</i>
                  CollegeSapien
                </span>
                <span className="wwd-app es">
                  <i>es</i>
                  EventSapien
                </span>
                <span className="wwd-app soon" />
                <span className="wwd-app soon" />
                <span className="wwd-app soon" />
                <span className="wwd-app soon" />
              </div>
            </div>
          </li>
        </ul>
      </div>
    </section>
  )
}
