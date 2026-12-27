import { Fragment, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { applyToProgram, sendGoalFile, sendGoalLink } from '../lib/api'
import { ProgramProvider, useProgram } from '../lib/program'
import { day, roleName } from '../lib/format'
import { Earned, Finished } from '../components/Recognition'
import { avatarForRole } from '../lib/roleAvatars'
import LufyLoader from '../components/LufyLoader'

const MAX_FILE_BYTES = 10 * 1024 * 1024

function Title({ roleId, heading, children }) {
  const avatar = avatarForRole(roleId)
  return (
    <div className="profile-head">
      {avatar && <img className="mascot" src={avatar.src} alt={avatar.alt} width="72" height="72" />}
      <div>
        <h1>{heading}</h1>
        {children}
      </div>
    </div>
  )
}

/** Shown instead of the form while another program holds the student. */
function Elsewhere({ held }) {
  return (
    <div className="notice">
      <p>
        You can join one program at a time, and you’re already in{' '}
        <Link to={`/programs/${held.programId}`}>{held.title || 'another program'}</Link>.
      </p>
    </div>
  )
}

function Learning({ items }) {
  return (
    <ul className="learn">
      {items.map((item, i) => (
        <li key={`${item.url}-${i}`}>
          <a href={item.url} target="_blank" rel="noreferrer">
            <strong>{item.title}</strong>
            <small>Opens in a new tab</small>
          </a>
        </li>
      ))}
    </ul>
  )
}

function ApplyForm({ programId, questions = [] }) {
  const { show } = useProgram()
  const [why, setWhy] = useState('')
  const [answers, setAnswers] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const empty = (q) => !(answers[q.id] || '').length
  const missing = why.trim().length < 10
    ? 'Write a sentence about why.'
    : questions.some((q) => q.required && empty(q)) ? 'Answer the required questions.' : ''
  const toggle = (q, o) => {
    const now = answers[q.id] || []
    setAnswers({ ...answers, [q.id]: now.includes(o) ? now.filter((x) => x !== o) : [...now, o] })
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      show(await applyToProgram({ programId, why, answers }))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="apply" onSubmit={submit}>
      <h2>Apply</h2>
      <label className="field">
        <span className="field-label">Why this role?</span>
        <textarea rows={4} maxLength={600} value={why} onChange={(e) => setWhy(e.target.value)} />
      </label>
      {questions.map((q) => (
        <div key={q.id} className="field">
          <span className="field-label">{q.label}{q.required ? ' *' : ''}</span>
          {q.type === 'short' && <input maxLength={300} value={answers[q.id] || ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />}
          {q.type === 'long' && <textarea rows={4} maxLength={2000} value={answers[q.id] || ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />}
          {q.type === 'one' && q.options.map((o) => (
            <label key={o}><input type="radio" name={q.id} checked={answers[q.id] === o} onChange={() => setAnswers({ ...answers, [q.id]: o })} /> {o}</label>
          ))}
          {q.type === 'many' && q.options.map((o) => (
            <label key={o}><input type="checkbox" checked={(answers[q.id] || []).includes(o)} onChange={() => toggle(q, o)} /> {o}</label>
          ))}
        </div>
      ))}
      {error && <p className="form-error" role="alert">{error}</p>}
      {missing && <p className="muted">{missing}</p>}
      <button type="submit" className="btn dark lg block" disabled={busy || Boolean(missing)} aria-busy={Boolean(busy)}>
        {busy ? 'Applying…' : 'Apply'}
      </button>
    </form>
  )
}

function OpenProgram({ program, roleId, elsewhere }) {
  return (
    <>
      <p>
        {day(program.startDate)} to {day(program.endDate)}. Four weeks, one goal each week.
      </p>
      <div className="notice">
        <p>
          <strong>Mentor weeks:</strong> have your week 1 and week 2 goals approved on time and you get a mentor for weeks 3
          and 4.
        </p>
        <p>
          <strong>Pass your final goal with your mentor:</strong> certificate, goodies and an invite to the campus group.
        </p>
      </div>
      {elsewhere ? (
        <Elsewhere held={elsewhere} />
      ) : (
        <>
          <p>You’re applying as a <strong>{roleName(roleId)}</strong> learner. <Link to="/role">Change role</Link></p>
          <ApplyForm programId={program.id} questions={program.questions} />
        </>
      )}
    </>
  )
}

/** Four weeks with the mentor gate between week 2 and week 3. */
function Strip({ weeks, week, phase, selected, onSelect }) {
  const label = (w) => {
    if (w.submission) return { approved: 'Approved', pending: 'Waiting', changes: 'Changes' }[w.submission.status]
    if (!w.unlocked) return 'Locked'
    if (w.canSubmit) return 'To do'
    if (phase === 'upcoming') return 'Preview'
    return phase === 'selfpaced' && w.n > 2 ? 'Read' : 'Closed'
  }
  return (
    <ol className="weeks" aria-label="Your four weeks">
      {weeks.map((w) => (
        <Fragment key={w.n}>
          {w.n === 3 && <li className="gate" aria-hidden="true" />}
          <li>
            <button
              type="button"
              disabled={!w.unlocked}
              aria-current={w.n === week ? 'step' : undefined}
              aria-pressed={w.n === selected}
              onClick={() => onSelect(w.n)}
            >
              <b>{w.n}{w.submission?.status === 'approved' ? ' ✓' : ''}</b>
              <small>{label(w)}</small>
            </button>
          </li>
        </Fragment>
      ))}
    </ol>
  )
}

function gateText(tribe, program, today) {
  const { phase, mentor } = program
  if (phase === 'reviewing') {
    return today < tribe.resultsBy
      ? `We’re reviewing week 2. Results by ${day(tribe.resultsBy)}.`
      : 'We’re reviewing week 2. Results are coming soon.'
  }
  if (phase === 'mentor') {
    return `You’re in for the mentor weeks. ${mentor ? `Your mentor is ${mentor.name}.` : 'We’ll share your mentor’s name soon.'}`
  }
  if (phase === 'selfpaced') {
    return 'Mentor weeks went to students with both goals approved. Weeks 3 and 4 are open for you to read, and you can apply to the next tribe.'
  }
  return `Weeks 3 and 4 are mentor weeks. To get in, have weeks 1 and 2 approved. Send both by ${day(tribe.week2Deadline)}.`
}

function Work({ submission }) {
  return submission.link ? (
    <p><a href={submission.link} target="_blank" rel="noreferrer">{submission.link}</a></p>
  ) : (
    <p>File: {submission.fileName}</p>
  )
}

function SendForm({ tribeId, week }) {
  const { show } = useProgram()
  const sent = week.submission
  const [mode, setMode] = useState(sent?.fileName ? 'file' : 'link')
  const [link, setLink] = useState(sent?.link || '')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tooBig = file && file.size > MAX_FILE_BYTES
  const ready = mode === 'link' ? link.trim() : file && !tooBig

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const next = mode === 'link' ? await sendGoalLink(tribeId, week.n, link.trim()) : await sendGoalFile(tribeId, week.n, file)
      show(next)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="send" onSubmit={submit} noValidate>
      <div className="switch" role="group" aria-label="What are you sending?">
        {['link', 'file'].map((m) => (
          <button key={m} type="button" className={`btn${mode === m ? ' dark' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m === 'link' ? 'A link' : 'A file'}
          </button>
        ))}
      </div>
      {mode === 'link' ? (
        <label key="link" className="field">
          <span className="field-label">Link to your work</span>
          <input type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
        </label>
      ) : (
        <label key="file" className="field">
          <span className="field-label">PDF or image, up to 10 MB</span>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </label>
      )}
      {tooBig && <p className="form-error" role="alert">That file is over 10 MB. Choose a smaller one, or send a link.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="btn dark lg block" disabled={busy || !ready} aria-busy={Boolean(busy)}>
        {busy ? 'Sending…' : 'Send for review'}
      </button>
    </form>
  )
}

function WeekPanel({ tribe, program, week, today }) {
  const [replacing, setReplacing] = useState(false)
  const sent = week.submission
  const status = sent?.status
  const upcoming = program.phase === 'upcoming'
  const readOnly = program.phase === 'selfpaced' && week.n > 2

  let due = ''
  if (upcoming) due = `Opens ${day(tribe.startDate)}`
  else if (week.canSubmit && status !== 'pending') {
    due = week.closes && today > week.due ? `Was due ${day(week.due)}. You can still send until ${day(week.closes)}.` : `Send by ${day(week.due)}`
  }

  return (
    <section className="week" aria-labelledby="week-h">
      <h2 id="week-h">Week {week.n}: {week.goal}</h2>
      {due && <p><strong>{due}</strong></p>}
      <p><strong>Done when:</strong> {week.passCriteria}</p>

      {status === 'pending' && (
        <div className="pg-status waiting" role="status">
          <h3>Waiting for review</h3>
          <p>Sent {day(sent.submittedOn)}. Usually reviewed within 2 days.</p>
          <Work submission={sent} />
          {week.canSubmit && !replacing && (
            <button type="button" className="linkish" onClick={() => setReplacing(true)}>Replace what you sent</button>
          )}
        </div>
      )}
      {status === 'approved' && (
        <div className="pg-status approved" role="status">
          <h3>Approved</h3>
          {sent.comment && <p className="comment">{sent.comment}</p>}
          <Work submission={sent} />
        </div>
      )}
      {status === 'changes' && (
        <div className="pg-status changes" role="status">
          <h3>Needs changes</h3>
          <p className="comment">{sent.comment}</p>
          <Work submission={sent} />
          {!week.canSubmit && <p>This week has closed.</p>}
        </div>
      )}
      {!sent && !week.canSubmit && !upcoming && (
        <p className="muted">{readOnly ? 'Read at your own pace. There is nothing to send.' : 'Nothing was sent. This week has closed.'}</p>
      )}

      {week.canSubmit && (status !== 'pending' || replacing) && <SendForm tribeId={tribe.id} week={week} />}

      {week.items.length > 0 && (
        <>
          <h3>This week’s learning</h3>
          <Learning items={week.items} />
        </>
      )}
    </section>
  )
}

function Enrolled({ tribe, program, application, today, earned }) {
  // Open on work that needs changes, else this week. Stay there after sending, so the result is visible.
  const [picked, setPicked] = useState(() => {
    const redo = program.weeks.find((w) => w.canSubmit && w.submission?.status === 'changes')
    return redo?.n || Math.max(1, program.week)
  })
  const unlocked = program.weeks.filter((w) => w.unlocked)
  const selected = unlocked.find((w) => w.n === picked) || unlocked[unlocked.length - 1]

  return (
    <>
      <Title roleId={tribe.roleId} heading={`${roleName(tribe.roleId)} tribe`}>
        {tribe.title && <p>{tribe.title}</p>}
        <p>
          {program.phase === 'upcoming' ? `You’re in. Starts ${day(tribe.startDate)}.` : application?.pathTitle}
        </p>
      </Title>
      <Strip weeks={program.weeks} week={program.week} phase={program.phase} selected={selected.n} onSelect={setPicked} />
      {program.completion ? (
        <>
          <Finished tribeId={tribe.id} completion={program.completion} />
          {earned}
        </>
      ) : (
        <>
          <p className="gate-note">{gateText(tribe, program, today)}</p>
          {program.mentor?.meet && (
            <p className="gate-note"><strong>Meeting your mentor:</strong> {program.mentor.meet}</p>
          )}
        </>
      )}
      <WeekPanel key={`${selected.n}:${selected.submission?.revision || 0}`} tribe={tribe} program={program} week={selected} today={today} />
    </>
  )
}

function ProgramView() {
  const { data, error, reload } = useProgram()

  if (!data) {
    return (
      <div className="pad">
        <Link to="/campus/programs">← My programs</Link>
        {error ? (
          <>
            <p className="form-error" role="alert">{error}</p>
            <button type="button" className="btn dark" onClick={reload}>Try again</button>
          </>
        ) : (
          <div className="inline-loading" aria-busy="true">
            <LufyLoader size={88} label="Loading your program" />
            <p className="muted" aria-hidden="true">Loading your program…</p>
          </div>
        )}
      </div>
    )
  }

  const { state, roleId, intake, tribe, program, application, today, elsewhere } = data
  const earned = <Earned data={data} />
  const finishedHere = state === 'enrolled' && program.completion
  const heading = (line) => (
    <Title roleId={roleId} heading={intake.title}>
      <p>{line}</p>
    </Title>
  )
  return (
    <div className="pad program">
      <Link to="/campus/programs">← My programs</Link>
      {error && <p className="form-error" role="alert">Couldn’t refresh. {error}</p>}
      {state === 'open' && (
        <>
          {heading('Applications are open.')}
          <OpenProgram program={intake} roleId={roleId} elsewhere={elsewhere} />
        </>
      )}
      {state === 'applied' && (
        <>
          {heading('Application sent.')}
          <div className="pg-status waiting" role="status">
            <h2>We’re reading it</h2>
            <p>{today < intake.startDate ? `We’ll reply before it starts on ${day(intake.startDate)}.` : 'We’ll reply soon.'}</p>
            {application?.pathTitle && <p>Path: {application.pathTitle}</p>}
          </div>
        </>
      )}
      {state === 'waiting' && (
        <>
          {heading('You’re approved.')}
          <div className="pg-status waiting" role="status">
            <h2>The {roleName(roleId)} tribe isn’t available yet</h2>
            <p>Stay tuned. Your four weeks will show here when it is.</p>
          </div>
        </>
      )}
      {state === 'declined' && (
        <>
          {heading('Not selected this time.')}
          <p>Stay tuned for our upcoming mentorship program.</p>
        </>
      )}
      {state === 'closed' && (
        <>
          {heading('Applications are closed.')}
          <p>Stay tuned for our upcoming mentorship program.</p>
        </>
      )}
      {state === 'enrolled' && (
        <Enrolled key={tribe.id} tribe={tribe} program={program} application={application} today={today} earned={earned} />
      )}
      {!finishedHere && earned}
    </div>
  )
}

export default function Program() {
  const { id } = useParams()
  return (
    <ProgramProvider key={id} id={id}>
      <ProgramView />
    </ProgramProvider>
  )
}
