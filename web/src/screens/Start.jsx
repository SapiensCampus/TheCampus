import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import LufyPeek from './start/LufyPeek'
import { useLocation, useSearchParams } from 'react-router-dom'
import { PASSOUT_YEARS, INVITE_REQUIRED, useSession } from '../lib/session'
import { LufySays } from '../components/Chrome'
import { Combobox } from '../components/Combobox'
import { Arrow } from './landing/icons'
import './landing/landing.css'
import './start-profile.css'
import './start-auth.css'

const Badge3D = lazy(() => import('./start/Badge3D'))

// if WebGL or the 3D code fails, show the flat badge instead
class Fallback extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function canWebGL() {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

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

// step numbers below count the invite step; drop it from the count while it is skipped
const SKIPPED = INVITE_REQUIRED ? 0 : 1
const TOTAL = 5 - SKIPPED

/** Invite, sign-up and log-in: the mascot panel on the left (a strip on phones), the form in a card. */
function OnboardShell({ step, title, say, onBack, children }) {
  return (
    <div className="ln pf ob">
      <aside className="pf-panel ob-panel" aria-hidden="true">
        <div className="pf-panel-top">
          <span className="pf-logo">
            <img src="/lufy-icon.webp" alt="" width="30" height="30" />
            SapiensCampus
          </span>
          {step && <span className="pf-panel-count">{step - SKIPPED} / {TOTAL}</span>}
        </div>
        <LufyPeek say={say} />
      </aside>

      <div className="pf-main">
        <header className="pf-top">
          <button type="button" className="pf-back" onClick={onBack} aria-label="Back">
            <Arrow dir="left" />
          </button>
          {step && (
            <>
              <div className="pf-bar" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={step - SKIPPED} aria-label="Setup progress">
                <b style={{ width: `${((step - SKIPPED) / TOTAL) * 100}%` }} />
              </div>
              <span className="pf-top-count" aria-hidden="true">
                {step - SKIPPED}/{TOTAL}
              </span>
            </>
          )}
        </header>

        <div className="pf-band ob-band" aria-hidden="true">
          <LufyPeek say={say} />
        </div>

        <div className="pf-stage">
          <h1 className="pf-title">
            {title || (
              <>
                Your campus <span className="ln-hand-em ln-tagword ln-tagword--y">pass.</span>
              </>
            )}
          </h1>
          {children}
        </div>
      </div>
    </div>
  )
}

export function Invite() {
  return INVITE_REQUIRED ? <InviteForm /> : <SkipInvite />
}

/** Straight to sign-up, still remembering the code from a friend's share link so they get the credit. */
function SkipInvite() {
  const { setInviteCode, go } = useSession()
  const [params] = useSearchParams()
  useEffect(() => {
    const code = (params.get('code') || '').trim().toUpperCase()
    if (code) setInviteCode(code)
    go('/start/signin', { replace: true })
  }, [params, setInviteCode, go])
  return null
}

function InviteForm() {
  const { onCheckInvite, submitting, error, setError, go } = useSession()
  // an error left over from another screen doesn't belong here
  useEffect(() => setError(''), [setError])
  const [params] = useSearchParams()
  const [code, setCode] = useState(() => (params.get('code') || '').toUpperCase()) // a friend's share link
  const ready = Boolean(code.trim())
  const back = () => go('/discover')
  return (
    <OnboardShell step={1} onBack={back} say="Psst. Got the code?">
      <form
        className="pf-card"
        aria-labelledby="ob-q"
        onSubmit={(e) => {
          e.preventDefault()
          onCheckInvite(code)
        }}
      >
        <p className="pf-count">Step 1 of 5</p>
        <h2 id="ob-q">Got an invite code?</h2>
        <p className="pf-sub">Your campus group or a friend shares it.</p>
        <div className="pf-fields">
          <label className="field">
            <span className="field-label">Invite code</span>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="CAMPUS26"
              autoComplete="off"
              autoFocus
              spellCheck="false"
              className="ob-code"
              aria-invalid={error ? 'true' : undefined}
            />
          </label>
        </div>
        {error && (
          <div className="pf-error" role="alert">
            <strong>That code didn’t work</strong>
            <p>{String(error).replace(/\.?$/, '.')} Check the code and try again.</p>
          </div>
        )}
        <div className="pf-foot">
          {!ready && <p className="pf-reason" role="status">Type your invite code to continue.</p>}
          <div className="pf-actions">
            <button type="button" className="ln-btn light" onClick={back}>
              <Arrow dir="left" /> Back
            </button>
            <button type="submit" className="ln-btn yellow" disabled={!ready || submitting}>
              {submitting ? 'Checking…' : 'Unlock'} <Arrow />
            </button>
          </div>
        </div>
      </form>
    </OnboardShell>
  )
}

export function SignIn() {
  const { inviteCode, inviteLabel, error, setError, busyAuth, onGoogleAuth, onEmailAuth, go, loading, user } = useSession()
  useEffect(() => setError(''), [setError])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const login = useLocation().state?.login
  const [mode, setMode] = useState(login ? 'signin' : 'signup')
  const signup = mode === 'signup'
  const back = () => (login ? go(-1) : go(INVITE_REQUIRED ? '/start/invite' : '/discover'))
  // A new account needs a checked invite code first; without one, sign-up starts at the invite step.
  useEffect(() => {
    if (INVITE_REQUIRED && !loading && !user && signup && !inviteCode) go('/start/invite', { replace: true })
  }, [loading, user, signup, inviteCode, go])
  return (
    <OnboardShell
      step={login ? undefined : 2}
      say={login ? 'Oh hey, welcome back.' : signup ? 'You’re in! Now save your spot.' : 'Welcome back!'}
      title={
        login ? (
          <>
            Welcome <span className="ln-hand-em ln-tagword ln-tagword--y">back.</span>
          </>
        ) : undefined
      }
      onBack={back}
    >
      <section className="pf-card ob-card" aria-labelledby="ob-q">
        <p className="pf-count">{login ? 'Log in' : `Step ${2 - SKIPPED} of ${TOTAL}${inviteLabel ? ` · ${inviteLabel}` : ''}`}</p>
        <h2 id="ob-q">{signup ? 'Make your account.' : 'Log in to carry on.'}</h2>
        <p className="pf-sub">{signup ? 'It keeps your role and progress safe.' : 'Use the account you made before.'}</p>

        <button type="button" className="ln-btn light ob-google" disabled={busyAuth} onClick={onGoogleAuth}>
          <GoogleLogo />
          {signup ? 'Sign up with Google' : 'Log in with Google'}
        </button>
        <p className="ob-or"><span>or with email</span></p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            onEmailAuth({ mode, email, password })
          }}
        >
          <div className="pf-fields ob-fields">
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
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder={signup ? 'At least 6 characters' : 'Your password'}
              />
            </label>
          </div>
          {error && (
            <div className="pf-error" role="alert">
              <strong>Couldn’t {signup ? 'make your account' : 'log you in'}</strong>
              <p>{error}</p>
            </div>
          )}
          <div className="pf-foot">
            <div className="pf-actions">
              <button type="button" className="ln-btn light" onClick={back}>
                <Arrow dir="left" /> Back
              </button>
              <button type="submit" className="ln-btn yellow" disabled={busyAuth}>
                {busyAuth ? 'Working…' : signup ? 'Create account' : 'Log in'} <Arrow />
              </button>
            </div>
            <p className="ob-switch">
              {signup ? 'Already have an account?' : 'New here?'}{' '}
              {/* without a checked invite code, a new account starts at the invite step, so the code is asked once, up front */}
            <button type="button" onClick={() => (signup ? setMode('signin') : inviteCode || !INVITE_REQUIRED ? setMode('signup') : go('/start/invite'))}>
                {signup ? 'Log in' : 'Make an account'}
              </button>
            </p>
          </div>
        </form>
      </section>
    </OnboardShell>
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
  const needsInvite = INVITE_REQUIRED && !(s.inviteCode || s.profile?.inviteCode)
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
  const reason = { name: 'Add a name to continue.', college: 'Pick your college to continue.', department: 'Pick your department to continue.', year: 'Pick your passout year to continue.', mobile: s.mobile.replace(/\D/g, '').length >= 10 && needsInvite ? 'Enter your invite code to continue.' : 'Enter your 10-digit mobile number to continue.' }[key]
  // On the first question there is nothing to go back to: the sign-in page would send a
  // signed-in student straight back here. So Back becomes Sign out.
  const back = async () => {
    if (step) return setStep(step - 1)
    await s.onSignOut() // clears the session and returns to the landing page
  }
  const backLabel = step ? 'Back' : 'Sign out'

  // the pass swings on its lanyard whenever you move to another question
  const pass = useRef(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const els = [pass.current, ...document.querySelectorAll('.pf-mini')].filter(Boolean)
    els.forEach((el) => el.animate(
      [{ rotate: '0deg' }, { rotate: '5deg' }, { rotate: '-3.2deg' }, { rotate: '1.8deg' }, { rotate: '-0.8deg' }, { rotate: '0deg' }],
      { duration: 1400, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    ))
  }, [step])

  const digits = s.mobile.replace(/\D/g, '').slice(-10)
  const phone = digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits
  const initial = s.nickname.trim().charAt(0).toUpperCase()
  const ROWS = [
    ['college', 'College', answers.college],
    ['department', 'Department', answers.department],
    ['year', 'Batch of', answers.year],
    ['mobile', 'Mobile', phone],
  ]

  // the 3D badge sits in the side panel on wide screens and in a band above the question on phones
  const [gl] = useState(canWebGL)
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)')
    const set = () => setWide(mq.matches)
    mq.addEventListener('change', set)
    return () => mq.removeEventListener('change', set)
  }, [])
  const use3D = gl && wide
  const phone3D = gl && !wide
  const face3d = { ...answers, ready: last && ready }
  const badgeLabel = `Your student badge: ${[answers.name, answers.college, answers.department, answers.year && `batch of ${answers.year}`].filter(Boolean).join(', ') || 'not filled in yet'}.`

  const flat = (
    <div className="pf-hang">
      <span className="pf-lanyard" aria-hidden="true">
        <span>{'SAPIENS ✦ '.repeat(8)}</span>
      </span>
      <div className="pf-tilt">
        <div className="pf-cards" ref={pass}>
          <svg className="pf-hook" viewBox="0 0 48 112" aria-hidden="true">
            <defs>
              <linearGradient id="pf-metal" x1="0" x2="1">
                <stop offset="0" stopColor="#8d9298" />
                <stop offset="0.45" stopColor="#eef0f2" />
                <stop offset="1" stopColor="#6c7177" />
              </linearGradient>
            </defs>
            {/* D-ring the strap loops through */}
            <path d="M8 4 H40 V14 A16 16 0 0 1 8 14 Z" fill="none" stroke="url(#pf-metal)" strokeWidth="5" strokeLinejoin="round" />
            {/* swivel */}
            <rect x="19" y="28" width="10" height="7" rx="2" fill="url(#pf-metal)" stroke="#141414" strokeWidth="1.5" />
            <rect x="16" y="35" width="16" height="12" rx="4" fill="url(#pf-metal)" stroke="#141414" strokeWidth="1.5" />
            {/* lobster clasp */}
            <path d="M15 47 H33 L36 72 C38 92 30 102 24 102 C14 102 9 92 11 80 L13 72 Z" fill="url(#pf-metal)" stroke="#141414" strokeWidth="1.8" />
            <path d="M30 56 L31 74 C31 84 27 90 22 92" fill="none" stroke="#141414" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="31" y="58" width="6" height="9" rx="2" fill="#5c6166" stroke="#141414" strokeWidth="1.2" />
            {/* the ring end that passes through the badge hole */}
            <path d="M18 98 C18 108 30 108 30 98" fill="none" stroke="url(#pf-metal)" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <div className="pf-pass">
            <span className="pf-hole" aria-hidden="true" />
            <div className="pf-pass-top">
              <p className={`pf-pass-name${answers.name ? ' is-set' : ''}`} key={answers.name ? 'n' : 'e'}>
                {answers.name || 'Your name'}
              </p>
              <dl className="pf-pass-rows">
                {ROWS.filter(([k]) => k !== 'mobile').map(([k, label, v]) => (
                  <div key={k} className={`pf-row${v ? ' is-set' : ''}${PROFILE_STEPS[step] === k ? ' is-now' : ''}`}>
                    <dt>{label}</dt>
                    <dd>{v ? <span>{v}</span> : <i aria-hidden="true" />}</dd>
                  </div>
                ))}
              </dl>
              <p className="pf-pass-role">Student{answers.year ? ` · ${answers.year}` : ''}</p>
            </div>
            <div className="pf-pass-bottom" aria-hidden="true">
              <div className="pf-pass-art">
                <svg viewBox="0 0 200 120" className="pf-squiggle">
                  <path d="M-10 70 C 30 10, 60 110, 90 50 S 140 -10, 150 40 S 120 100, 170 80" />
                </svg>
                <img src="/lufy-icon.webp" alt="" className="pf-pass-lufy" />
                <span className="pf-pass-big">Campus</span>
                <span className="pf-stamp">{step === PROFILE_STEPS.length - 1 && ready ? 'Ready!' : 'Sapiens'}</span>
              </div>
              <div className="pf-pass-strip"><span>SAPIENS</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <form className="ln pf" onSubmit={next}>
      <aside className="pf-panel" aria-label="Your profile so far">
        <div className="pf-panel-top">
          <span className="pf-logo">
            <img src="/lufy-icon.webp" alt="" width="30" height="30" />
            SapiensCampus
          </span>
          <span className="pf-panel-count">{step + 1} / {PROFILE_STEPS.length}</span>
        </div>

        {use3D ? (
          <div className="pf-3d-wrap">
            <Fallback fallback={flat}>
              <Suspense fallback={null}>
                <Badge3D face={face3d} label={badgeLabel} step={step} steps={PROFILE_STEPS.length} />
              </Suspense>
            </Fallback>
          </div>
        ) : (
          flat
        )}

        <ol className="pf-steps">
          {PROFILE_STEPS.map((k, i) => {
            const state = i < step ? 'done' : i === step ? 'now' : 'next'
            return (
              <li key={k} className={`pf-step is-${state}`}>
                <button type="button" disabled={i > step} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                  <span className="pf-dot" aria-hidden="true">{i < step ? '✓' : i + 1}</span>
                  <span className="pf-step-name">{LABELS[k]}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </aside>

      <div className="pf-main">
        <header className="pf-top">
          <button type="button" className="pf-back" onClick={back} aria-label={backLabel} title={backLabel}>
            <Arrow dir="left" />
          </button>
          <div className="pf-bar" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={3 - SKIPPED + step / PROFILE_STEPS.length} aria-label="Setup progress">
            <b style={{ width: `${((3 - SKIPPED + step / PROFILE_STEPS.length) / TOTAL) * 100}%` }} />
          </div>
          <span className="pf-top-count" aria-hidden="true">{step + 1}/{PROFILE_STEPS.length}</span>
        </header>

        {phone3D && (
          <div className="pf-band">
            <Fallback fallback={null}>
              <Suspense fallback={null}>
                <Badge3D face={face3d} label={badgeLabel} step={step} steps={PROFILE_STEPS.length} compact />
              </Suspense>
            </Fallback>
          </div>
        )}

        {/* phones without WebGL: the pass as a small ticket */}
        <div className={`pf-mini${phone3D ? ' is-off' : ''}`} aria-hidden="true">
          <span className={`pf-avatar${initial ? ' is-set' : ''}`} key={initial || 'lufy'}>
            {initial || <img src="/lufy-icon.webp" alt="" />}
          </span>
          <div className="pf-mini-text">
            <span className="pf-mini-tag">Student pass</span>
            <b className={answers.name ? 'is-set' : ''}>{answers.name || 'Your name'}</b>
            <span className="pf-mini-line">
              {[answers.college, answers.department, answers.year && `Batch of ${answers.year}`].filter(Boolean).join(' · ') || 'Fills in as you answer'}
            </span>
          </div>
        </div>

        <div className="pf-stage">
          <h1 className="pf-title">
            Your campus <span className="ln-hand-em ln-tagword ln-tagword--y">profile.</span>
          </h1>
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
                <Arrow dir="left" /> {backLabel}
              </button>
              <button type="submit" className="ln-btn yellow" disabled={!ready || s.submitting}>
                {s.submitting ? 'Working…' : last ? 'Save and continue' : 'Continue'} <Arrow />
              </button>
            </div>
          </div>
        </section>
        </div>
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
