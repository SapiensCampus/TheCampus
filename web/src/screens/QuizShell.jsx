import LufyPeek from './start/LufyPeek'
import { Arrow } from './landing/icons'
import './landing/landing.css'
import './start-profile.css'
import './start-auth.css'
import './quiz.css'

/** The signup screens' frame, for the quiz: Lufy on the ink panel, one thing to do on the right. */
export default function QuizShell({ say, count, onBack, progress, band = false, children }) {
  return (
    <div className="ln pf ob qf">
      <aside className="pf-panel ob-panel" aria-hidden="true">
        <div className="pf-panel-top">
          <span className="pf-logo">
            <img src="/lufy-icon.webp" alt="" width="30" height="30" />
            SapiensCampus
          </span>
          {count && <span className="pf-panel-count">{count}</span>}
        </div>
        <LufyPeek say={say} />
      </aside>

      <div className="pf-main">
        <header className="pf-top">
          <button type="button" className="pf-back" onClick={onBack} aria-label="Back">
            <Arrow dir="left" />
          </button>
          {progress}
          {count && <span className="pf-top-count" aria-hidden="true">{count}</span>}
        </header>

        {band && (
          <div className="pf-band ob-band" aria-hidden="true">
            <LufyPeek say={say} />
          </div>
        )}

        <div className="pf-stage">{children}</div>
      </div>
    </div>
  )
}
