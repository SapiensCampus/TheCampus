import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { PASSOUT_YEARS, useSession } from '../lib/session'
import { LufySays } from '../components/Chrome'
import { Combobox } from '../components/Combobox'
import { Arrow } from './landing/icons'
import './landing/landing.css'
import './start-profile.css'

/** Duolingo-style onboarding frame: back + progress on top, one thing in the middle, CTA at the bottom. */
function Frame({ step, of, onBack, children, cta, ctaDisabled, onCta, ctaBusy, secondary, reason }) {
  return (
    <div className="onboard">
      <div className="onboard-top">
        <button type="button" className="lesson-x" onClick={onBack} aria-label="Back">
          ←
        </button>
        <div className="lesson-bar" role="progressbar" aria-valuemin={0} aria-valuemax={of} aria-valuenow={step} aria-label="Setup progress">
          <b style={{ width: `${(step / of) * 100}%` }} />
        </div>
      </div>
      <div className="onboard-body">{children}</div>
      <div className="lesson-foot">
        {secondary}
        {ctaDisabled && reason && <p className="muted" role="status">{reason}</p>}
        <button type="submit" className="btn dark lg block" disabled={ctaDisabled || ctaBusy} onClick={onCta}>
          {ctaBusy ? 'Working…' : cta}
        </button>
      </div>
    </div>
  )
}

export function Invite() {
  const { onCheckInvite, submitting, error, go } = useSession()
  const [params] = useSearchParams()
  const [code, setCode] = useState(() => (params.get('code') || '').toUpperCase()) // a friend's share link
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onCheckInvite(code)
      }}
    >
      <Frame step={1} of={5} onBack={() => go('/discover')} cta="Unlock" ctaDisabled={!code.trim()} reason="Type your invite code to continue." ctaBusy={submitting}>
        <LufySays>Got a code from your campus group? Type it in.</LufySays>
        <label className="field">
          <span className="field-label">Invite code</span>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CAMPUS26"
            autoComplete="off"
            aria-invalid={error ? 'true' : undefined}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error} Check the code and try again.
          </p>
        )}
      </Frame>
    </form>
  )
}

/** Google's four-colour "G". */
function GoogleLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export function SignIn() {
  const { inviteLabel, error, busyAuth, onGoogleAuth, onEmailAuth, go } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const login = useLocation().state?.login
  const [mode, setMode] = useState(login ? 'signin' : 'signup')
  return (
    <div className="onboard">
      <div className="onboard-top">
        <button type="button" className="lesson-x" onClick={() => go(login ? -1 : '/start/invite')} aria-label="Back">
          ←
        </button>
        {!login && (
          <div className="lesson-bar" role="progressbar" aria-valuemin={0} aria-valuemax={5} aria-valuenow={2} aria-label="Setup progress">
            <b style={{ width: '40%' }} />
          </div>
        )}
      </div>
      <div className="onboard-body">
        <LufySays>
          {login
            ? 'Log in to start or pick up your path.'
            : `You’re unlocked${inviteLabel ? ` · ${inviteLabel}` : ''}. Sign in to save your path.`}
        </LufySays>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="btn lg block" disabled={busyAuth} onClick={onGoogleAuth}>
          <GoogleLogo />
          {busyAuth ? 'Opening…' : 'Sign in with Google'}
        </button>
        <p className="or">or use email</p>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            onEmailAuth({ mode, email, password })
          }}
        >
          <label className="field">
            <span className="field-label">Email</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@college.edu" />
          </label>
          <label className="field">
            <span className="field-label">Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="At least 6 characters"
            />
          </label>
          <button type="submit" className="btn dark lg block" disabled={busyAuth}>
            {busyAuth ? 'Working…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>
          <button type="button" className="linkish email-auth-link" onClick={() => setMode((m) => (m === 'signup' ? 'signin' : 'signup'))}>
            {mode === 'signup' ? 'Already have an account? Sign in' : 'Need an account? Sign up'}
          </button>
        </form>
      </div>
    </div>
  )
}

function collegeCountCopy(count, name) {
  if (!name) return ''
  if (!count || count < 5) return `You’re among the first from ${name}.`
  return `${count} students from ${name} already exploring.`
}

const PROFILE_STEPS = ['name', 'college', 'department', 'year', 'mobile']

/** One question per screen: name → college → department → passout year → mobile. */
export function ProfileSteps() {
  const s = useSession()
  const [step, setStep] = useState(0)
  const [inviteInput, setInviteInput] = useState('')
  const needsInvite = !(s.inviteCode || s.profile?.inviteCode)
  const key = PROFILE_STEPS[step]

  // Errors from a failed save belong to the last screen; clear them when moving back.
  useEffect(() => {
    s.setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  // Prefill with the first word of the sign-in name; the student can change it.
  useEffect(() => {
    if (!s.nickname) s.setNickname(String(s.profile?.displayName || s.user?.displayName || '').trim().split(/\s+/)[0] || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ready = {
    name: s.nickname.trim().length > 0,
    college: Boolean(s.collegeId),
    department: Boolean(s.departmentId),
    year: PASSOUT_YEARS.includes(Number(s.passoutYear)),
    mobile: s.mobile.replace(/\D/g, '').length >= 10 && (!needsInvite || inviteInput.trim()),
  }[key]

  function next(e) {
    e.preventDefault()
    if (step < PROFILE_STEPS.length - 1) setStep(step + 1)
    else s.onSaveProfile(inviteInput)
  }

  const prompt = {
    name: ['What should we call you?', 'A first name or nickname is fine.'],
    college: ['Where do you study?', 'Pick your college.'],
    department: ['Which department are you in?', ''],
    year: ['When do you finish college?', ''],
    mobile: ['Last one. Your mobile number.', 'For the campus WhatsApp group.'],
  }[key]

  const deptName = s.departments.find((d) => d.id === s.departmentId)?.name
  const answers = {
    name: s.nickname.trim(),
    college: s.selectedCollege?.name || (s.collegeId && !s.selectedCollege ? 'Not listed' : ''),
    department: deptName || '',
    year: s.passoutYear ? String(s.passoutYear) : '',
    mobile: s.mobile ? s.mobile : '',
  }
  const LABELS = { name: 'Name', college: 'College', department: 'Department', year: 'Passout year', mobile: 'Mobile' }
  const last = step === PROFILE_STEPS.length - 1
  const reason = { name: 'Add a name to continue.', college: 'Pick your college to continue.', department: 'Pick your department to continue.', year: 'Pick your passout year to continue.', mobile: 'Enter your 10-digit mobile number to continue.' }[key]
  const back = () => (step ? setStep(step - 1) : s.go('/start/signin'))

  return (
    <form className="ln pf" onSubmit={next}>
      <header className="pf-top">
        <div className="ln-wrap pf-top-in">
          <button type="button" className="pf-back" onClick={back} aria-label="Back">
            <Arrow dir="left" />
          </button>
          <span className="pf-logo">
            <img src="/lufy-icon.webp" alt="" width="30" height="30" />
            SapiensCampus
          </span>
          <div className="pf-bar" role="progressbar" aria-valuemin={0} aria-valuemax={5} aria-valuenow={3 + step / PROFILE_STEPS.length} aria-label="Setup progress">
            <b style={{ width: `${((3 + step / PROFILE_STEPS.length) / 5) * 100}%` }} />
          </div>
        </div>
      </header>

      <div className="ln-wrap pf-grid">
        <aside className="pf-side">
          <h1>
            Your campus <span className="ln-hand-em ln-tagword ln-tagword--y">profile.</span>
          </h1>
          <p className="pf-side-lead">Five quick questions, one at a time.</p>
          <ol className="pf-steps">
            {PROFILE_STEPS.map((k, i) => {
              const state = i < step ? 'done' : i === step ? 'now' : 'next'
              return (
                <li key={k} className={`pf-step is-${state}`}>
                  <button type="button" disabled={i > step} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                    <span className="pf-dot" aria-hidden="true">{i < step ? '✓' : i + 1}</span>
                    <span className="pf-step-text">
                      <span className="pf-step-label">{LABELS[k]}</span>
                      {i < step && answers[k] && <span className="pf-step-answer">{answers[k]}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <img className="pf-lufy" src="/lufy-standing.webp" alt="" />
        </aside>

        <section className="pf-card" aria-labelledby="pf-q">
          <p className="pf-count">Question {step + 1} of {PROFILE_STEPS.length}</p>
          <h2 id="pf-q">{prompt[0]}</h2>
          {prompt[1] && <p className="pf-sub">{prompt[1]}</p>}

          <div className="pf-fields">
            {key === 'name' && (
              <label className="field">
                <span className="field-label">First name or nickname</span>
                <input required maxLength={30} autoComplete="given-name" value={s.nickname} onChange={(e) => s.setNickname(e.target.value)} autoFocus />
                <span className="field-hint">Your name as your mentor will see it.</span>
              </label>
            )}
            {key === 'college' && (
              <>
                <Combobox label="College" placeholder="Type your college name" options={s.colleges} value={s.collegeId} onChange={s.setCollegeId} allowNew />
                <p className="field-hint">Not in the list? Type its full name and pick “Not listed”.</p>
                {s.collegeId && s.collegeCount !== null && (
                  <p className="college-count">{collegeCountCopy(s.collegeCount, s.selectedCollege?.name)}</p>
                )}
              </>
            )}
            {key === 'department' && (
              <Combobox label="Department" placeholder="Type your department, e.g. CSE" options={s.departments} value={s.departmentId} onChange={s.setDepartmentId} />
            )}
            {key === 'year' && (
              <fieldset className="pf-years">
                <legend className="field-label">Passout year</legend>
                <div>
                  {PASSOUT_YEARS.map((y) => (
                    <label key={y} className={Number(s.passoutYear) === y ? 'on' : ''}>
                      <input type="radio" name="passout" value={y} checked={Number(s.passoutYear) === y} onChange={() => s.setPassoutYear(String(y))} />
                      {y}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {key === 'mobile' && (
              <>
                <label className="field">
                  <span className="field-label">Mobile number</span>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    autoComplete="tel"
                    value={s.mobile}
                    onChange={(e) => s.setMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    pattern="[6-9][0-9]{9}"
                    autoFocus
                  />
                </label>
                {needsInvite && (
                  <label className="field">
                    <span className="field-label">Invite code</span>
                    <input required value={inviteInput} onChange={(e) => setInviteInput(e.target.value.toUpperCase())} placeholder="CAMPUS26" autoComplete="off" />
                    <span className="field-hint">You get this from your campus group.</span>
                  </label>
                )}
              </>
            )}
          </div>

          {s.error && (
            <div className="pf-error" role="alert">
              <strong>Couldn’t continue</strong>
              <p>{s.error}</p>
            </div>
          )}

          <div className="pf-foot">
            {!ready && <p className="pf-reason" role="status">{reason}</p>}
            <div className="pf-actions">
              <button type="button" className="ln-btn light" onClick={back}>
                <Arrow dir="left" /> Back
              </button>
              <button type="submit" className="ln-btn yellow" disabled={!ready || s.submitting}>
                {s.submitting ? 'Working…' : last ? 'Save and continue' : 'Continue'} <Arrow />
              </button>
            </div>
          </div>
        </section>
      </div>
    </form>
  )
}

/** Before the quiz: how it works. */
export function Intro() {
  const s = useSession()
  return (
    <Frame
      step={5}
      of={5}
      onBack={() => s.go('/role')}
      cta={s.resumable ? 'Continue your quiz' : 'Start the quiz'}
      onCta={s.startQuiz}
    >
      <LufySays>{s.introText}</LufySays>
      <p className="muted">30 quick cards, about 5 minutes. No right answers.</p>
      {s.error && (
        <p className="form-error" role="alert">
          {s.error}
        </p>
      )}
    </Frame>
  )
}
