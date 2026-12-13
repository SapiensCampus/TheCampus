import { Link } from 'react-router-dom'
import { Arrow } from './landing/icons'
import { JOB_FAIRS, MEETUPS } from './landing/data'
import './landing/landing.css'

// Every event in one place: meetups, then job fairs and hiring drives.
export default function Activities() {
  return (
    <div className="ln">
      <header className="ln-nav">
        <div className="ln-wrap ln-nav-in">
          <Link to="/" className="ln-logo" aria-label="SapiensCampus home">
            <img src="/lufy-icon.webp" alt="" width="36" height="36" />
            <span>SapiensCampus</span>
          </Link>
          <Link to="/" className="ln-btn sm">
            <Arrow dir="left" /> Back home
          </Link>
        </div>
      </header>

      <main className="ln-sec ln-acts">
        <div className="ln-wrap">
          <div className="ln-sec-head">
            <h1>
              Everything we’ve <span className="ln-hand-em">done.</span>
            </h1>
            <p className="ln-lead">20+ events since 2023. Newest first.</p>
          </div>

          <h2 className="ln-acts-h">Meetups</h2>
          <ul className="ln-acts-grid">
            {MEETUPS.map((m) => (
              <li key={m.name}>
                <img src={m.img} alt="" loading="lazy" />
                <p className="ln-when">{m.when}</p>
                <h3>{m.name}</h3>
                <p className="ln-where">{m.where}</p>
                {m.desc && <p className="ln-desc">{m.desc}</p>}
              </li>
            ))}
          </ul>

          <h2 className="ln-acts-h">Job fairs and drives</h2>
          <ul className="ln-acts-fairs">
            {JOB_FAIRS.map((f) => (
              <li key={f.name}>
                <h3>{f.name}</h3>
                {f.note ? <p>{f.note}</p> : <p className="ln-todo">Details coming soon</p>}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  )
}
