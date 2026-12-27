import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  checkInvite,
  fetchCollegeStats,
  fetchColleges,
  fetchMe,
  fetchQuestions,
  peekColleges,
  peekQuestions,
  saveDiscovery,
  saveProfile,
  saveRole,
} from './api'
import {
  QUIZ_LENGTH,
  QUESTIONS_PER_AREA,
  profileOf,
  resolveRoles,
  toRole,
  selectQuizQuestions,
  scoreAnswers,
} from './scoring'
import {
  auth,
  createUserWithEmailAndPassword,
  googleProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from '../firebase'
import { identifyUser, startQuizTrace, stopQuizTrace, track, trackScreen } from './analytics'
import { avatarForRole } from './roleAvatars'

const STORAGE_KEY = 'sapiens-campus-discovery-v5'

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY)
    return JSON.parse(raw || 'null')
  } catch {
    return null
  }
}

function saveState(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Quota / private mode — ignore.
  }
}

// A role chosen on Discover, for the role page to confirm.
const NEXT_KEY = 'sapiens-campus-next'
export const clearNext = () => sessionStorage.removeItem(NEXT_KEY)
/** A role chosen on /discover, waiting on the role page. */
export const pickedRole = () => sessionStorage.getItem(NEXT_KEY) || ''

// A page that sent the student to sign in (voting), to open once their profile is done.
const AFTER_KEY = 'sapiens-campus-after'
export const setAfter = (path) => sessionStorage.setItem(AFTER_KEY, path)
export const clearAfter = () => sessionStorage.removeItem(AFTER_KEY)
/** The page waiting for this student after sign-up, if any. */
export const afterSignUp = () => sessionStorage.getItem(AFTER_KEY) || ''

function clearState() {
  try {
    clearNext()
    clearAfter()
    localStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

const INTRO_FALLBACK = 'Ikigai means “reason for being.” Give honest gut reactions and we’ll turn them into roles you can grow into.'

export const PASSOUT_YEARS = Array.from({ length: 6 }, (_, i) => 2027 + i)

export function isValidMobile(value) {
  let mobile = String(value || '').replace(/\D/g, '')
  if (mobile.length === 12 && mobile.startsWith('91')) mobile = mobile.slice(2)
  else if (mobile.length === 11 && mobile.startsWith('0')) mobile = mobile.slice(1)
  return /^[6-9]\d{9}$/.test(mobile)
}

function authErrorMessage(err, mode) {
  const code = err?.code || ''
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(code)) {
    return 'That email and password don’t match. Try again, or create an account.'
  }
  if (code === 'auth/email-already-in-use') return 'That email already has an account. Sign in instead.'
  if (code === 'auth/weak-password') return 'Use at least 6 characters.'
  if (code === 'auth/invalid-email') return 'Enter a valid email address.'
  if (code === 'auth/too-many-requests') return 'Too many tries. Wait a moment, then try again.'
  if (code === 'auth/network-request-failed') return 'You appear to be offline. Check your connection and try again.'
  if (mode === 'google') return 'Google sign-in didn’t finish. Try again.'
  return mode === 'signup' ? 'Couldn’t create the account. Try again.' : 'Couldn’t sign in. Try again.'
}

// Sign-up without an invite code for now. Keep in step with INVITE_REQUIRED in functions/index.js.
export const INVITE_REQUIRED = false

const PATHS = {
  landing: '/',
  invite: '/start/invite',
  signin: '/start/signin',
  profile: '/start/profile',
  role: '/role',
  intro: '/start/intro',
  quiz: '/quiz',
  result: '/result',
  campus: '/campus',
}
// Opening these while signed in moves on to the student's page. The landing page (/) is for everyone.
const ENTRY_PATHS = new Set([PATHS.invite, PATHS.signin])

// Firebase sign-in errors worth another try. Any other one means the saved sign-in is dead.
const PASSING_AUTH_ERRORS = new Set(['auth/network-request-failed', 'auth/too-many-requests', 'auth/internal-error', 'auth/timeout'])
const isDeadSession = (err) =>
  err.status === 401 || (String(err.code || '').startsWith('auth/') && !PASSING_AUTH_ERRORS.has(err.code))

const SessionContext = createContext(null)
export const useSession = () => useContext(SessionContext)

export function SessionProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const pathRef = useRef(location.pathname)
  pathRef.current = location.pathname

  const [pack, setPack] = useState(null)
  const [listedColleges, setColleges] = useState([])
  const [departments, setDepartments] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [quiz, setQuiz] = useState([])
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [boostIndex, setBoostIndex] = useState(0)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileFor, setProfileFor] = useState('') // uid whose profile has loaded, even when it is empty
  const [inviteCode, setInviteCode] = useState('')
  const [inviteLabel, setInviteLabel] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileTry, setProfileTry] = useState(0)
  const [collegeId, setCollegeId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [passoutYear, setPassoutYear] = useState('')
  const [mobile, setMobile] = useState('')
  const [nickname, setNickname] = useState('')
  const [collegeCount, setCollegeCount] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [busyAuth, setBusyAuth] = useState(false)
  const [confirmingRole, setConfirmingRole] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const pendingAuthEvent = useRef(null)
  const appliedUserRef = useRef(null)
  const profileRef = useRef(profile)
  profileRef.current = profile

  const boosts = pack?.boosts || []
  const midBoosts = boosts.filter((b) => String(b.id || '').startsWith('mid-'))
  const introText = boosts.find((b) => b.id === 'ikigai-intro')?.body || INTRO_FALLBACK
  const go = navigate

  function applyMe(me) {
    setProfile(me)
    if (me?.inviteCode) setInviteCode(me.inviteCode)
    if (me?.collegeId) {
      setCollegeId(me.collegeId)
      setDepartmentId(me.departmentId || '')
      setPassoutYear(me.passoutYear ? String(me.passoutYear) : '')
      if (me.mobile) setMobile(me.mobile)
    }
  }

  /** Where a signed-in student belongs: the campus hub once the profile is done, or the page that sent them to sign in. */
  function homeFor(me) {
    return me?.collegeId && me?.mobile ? afterSignUp() || PATHS.campus : PATHS.profile
  }

  /** The landing page's Join: straight to sign-up. Discover, awards and programs come after, in any order. */
  function goJoin() {
    setError('')
    clearNext()
    clearAfter()
    track('join_click')
    go(INVITE_REQUIRED ? PATHS.invite : PATHS.signin)
  }

  /** Discover's buttons, signed in: `next` is 'quiz', or a role id the role page asks to confirm. */
  function goDiscover(next) {
    if (next && next !== 'quiz') sessionStorage.setItem(NEXT_KEY, next)
    else clearNext()
    if (!user || !profile?.collegeId) return go(homeFor(profile))
    go(next === 'quiz' ? PATHS.intro : PATHS.role)
  }

  function goLogin() {
    setError('')
    clearAfter()
    track('log_in_click')
    go(PATHS.signin, { state: { login: true } })
  }

  useEffect(() => {
    return onAuthStateChanged(auth, (next) => {
      setUser(next)
      if (next?.uid) {
        identifyUser(next.uid, { auth_provider: next.providerData?.[0]?.providerId || 'unknown' })
      }
      setAuthChecked(true)
    })
  }, [])

  useEffect(() => {
    trackScreen(location.pathname)
  }, [location.pathname])

  // Catalog + saved quiz session.
  useEffect(() => {
    let alive = true
    let restored = false

    function restoreSession(qData) {
      if (restored) return
      restored = true
      const saved = loadState()
      if (saved?.inviteCode) {
        setInviteCode(saved.inviteCode)
        setInviteLabel(saved.inviteLabel || '')
      }
      if (saved?.quiz?.length === QUIZ_LENGTH && saved.answers) {
        const ids = new Set((qData.questions || []).map((q) => q.id))
        if (saved.quiz.every((q) => ids.has(q.id))) {
          setQuiz(saved.quiz)
          setAnswers(saved.answers)
          setIndex(Math.min(saved.index || 0, QUIZ_LENGTH - 1))
          setBoostIndex(saved.boostIndex || 0)
        }
      }
      if (saved?.collegeId) setCollegeId(saved.collegeId)
      if (saved?.departmentId) setDepartmentId(saved.departmentId)
      if (saved?.passoutYear) setPassoutYear(String(saved.passoutYear))
      if (saved?.mobile) setMobile(saved.mobile)
    }

    function applyCatalog(qData, cData) {
      setPack(qData)
      setColleges(cData?.colleges || [])
      setDepartments(cData?.departments || [])
    }

    const warmQ = peekQuestions()
    const warmC = peekColleges()
    if (warmQ) {
      applyCatalog(warmQ, warmC || {})
      restoreSession(warmQ)
      setLoading(false)
    }
    Promise.all([fetchQuestions(), fetchColleges()])
      .then(([qData, cData]) => {
        if (!alive) return
        applyCatalog(qData, cData)
        restoreSession(qData)
      })
      .catch((err) => {
        if (alive && !warmQ) setError(err.message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  // Load the student's profile when they sign in.
  useEffect(() => {
    if (!user) {
      appliedUserRef.current = null
      setProfile(null)
      setProfileFor('') // or signing back in would count as loaded, with no profile
      return undefined
    }
    if (!pendingAuthEvent.current && appliedUserRef.current === user.uid && profileRef.current) {
      return undefined
    }
    let alive = true
    setProfileError('')
    fetchMe()
      .then((data) => {
        if (!alive) return
        const me = data.user
        appliedUserRef.current = user.uid
        applyMe(me)
        setProfileFor(user.uid)
        setError('')
        const authKind = pendingAuthEvent.current
        if (authKind) {
          pendingAuthEvent.current = null
          track(
            authKind === 'google' ? 'sign_in_google_success' : authKind === 'signup' ? 'sign_up_email_success' : 'sign_in_email_success',
            { returning: Boolean(me?.collegeId), has_results: Boolean(me?.hasAnswers) }
          )
          go(homeFor(me))
        } else if (ENTRY_PATHS.has(pathRef.current)) {
          go(homeFor(me), { replace: true })
        }
      })
      .catch((err) => {
        if (!alive) return
        // The saved sign-in no longer works (account removed, session ended): drop it, so they can sign in again.
        if (isDeadSession(err)) {
          pendingAuthEvent.current = null
          signOut(auth).catch(() => {})
        } else setProfileError('Check your connection and try again.')
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profileTry])

  useEffect(() => {
    saveState({
      quiz, index, answers, boostIndex, inviteCode, inviteLabel,
      collegeId, departmentId, passoutYear, mobile,
    })
  }, [quiz, index, answers, boostIndex, inviteCode, inviteLabel, collegeId, departmentId, passoutYear, mobile])

  useEffect(() => {
    if (!collegeId || collegeId.startsWith('new:')) {
      setCollegeCount(null)
      return undefined
    }
    let active = true
    fetchCollegeStats(collegeId)
      .then((data) => active && setCollegeCount(data.signedUpCount || 0))
      .catch(() => active && setCollegeCount(null))
    return () => {
      active = false
    }
  }, [collegeId])

  const current = quiz[index]
  const answeredCount = Object.keys(answers).length

  const scores = useMemo(() => {
    if (!quiz.length || answeredCount < quiz.length) return null
    return scoreAnswers(quiz, answers)
  }, [quiz, answers, answeredCount])

  const savedRoles = profile?.roles
  const roleProfile = useMemo(() => {
    if (scores && pack) return resolveRoles(scores, pack.roleMap)
    if (!savedRoles?.length || !pack?.roleMap) return null
    const roles = savedRoles
      .map((r) => {
        const key = r.key || Object.keys(pack.roleMap).find((k) => pack.roleMap[k]?.id === r.id)
        const meta = pack.roleMap[key] || {}
        return toRole(key, r.score || 0, { ...meta, id: r.id || meta.id, name: r.name || meta.name })
      })
      .filter((r) => r.name)
    return roles.length ? profileOf(roles) : null
  }, [scores, pack, savedRoles])

  // A college the student typed stays hidden from the public list until an admin adds it; keep it pickable for them.
  const colleges = useMemo(() => {
    const own = profile?.collegeId && profile.collegeName && { id: profile.collegeId, name: profile.collegeName }
    return own && !listedColleges.some((c) => c.id === own.id) ? [...listedColleges, own] : listedColleges
  }, [listedColleges, profile])
  const selectedCollege = useMemo(() => colleges.find((c) => c.id === collegeId) || null, [colleges, collegeId])

  async function onCheckInvite(code) {
    setSubmitting(true)
    setError('')
    track('invite_submit')
    try {
      const data = await checkInvite(code)
      setInviteCode(data.code)
      setInviteLabel(data.label || '')
      track('invite_unlocked', { invite_label: data.label || '' })
      go(PATHS.signin)
    } catch (err) {
      track('invite_failed', { error: String(err.message || '').slice(0, 80) })
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function onGoogleAuth() {
    setBusyAuth(true)
    setError('')
    track('sign_in_google_click')
    try {
      pendingAuthEvent.current = 'google'
      appliedUserRef.current = null
      await signInWithPopup(auth, googleProvider)
    } catch (err) {
      pendingAuthEvent.current = null
      if (err.code !== 'auth/popup-closed-by-user') {
        track('sign_in_google_failed', { error: String(err.code || err.message).slice(0, 80) })
        setError(authErrorMessage(err, 'google'))
      } else {
        track('sign_in_google_cancelled')
      }
    } finally {
      setBusyAuth(false)
    }
  }

  async function onEmailAuth({ mode, email, password }) {
    setBusyAuth(true)
    setError('')
    track(mode === 'signup' ? 'sign_up_email_submit' : 'sign_in_email_submit')
    try {
      pendingAuthEvent.current = mode === 'signup' ? 'signup' : 'email'
      appliedUserRef.current = null
      if (mode === 'signup') await createUserWithEmailAndPassword(auth, email.trim(), password)
      else await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (err) {
      pendingAuthEvent.current = null
      track(mode === 'signup' ? 'sign_up_email_failed' : 'sign_in_email_failed', {
        error: String(err.code || err.message).slice(0, 80),
      })
      setError(authErrorMessage(err, mode))
    } finally {
      setBusyAuth(false)
    }
  }

  function showProfileError(message, code = 'profile_error') {
    setError(message)
    track('profile_failed', {
      error: String(message || '').slice(0, 100),
      code: String(code || '').slice(0, 40),
      has_invite: Boolean(inviteCode || profile?.inviteCode),
      college_id: collegeId || '',
      department_id: departmentId || '',
    })
  }

  /** Validates the onboarding fields and saves them. `extraInvite` is used when the code was lost. */
  async function onSaveProfile(extraInvite = '') {
    if (!user) {
      showProfileError('Please sign in again to continue.', 'not_signed_in')
      go(PATHS.signin)
      return
    }
    setSubmitting(true)
    setError('')
    const codeToUse = String(inviteCode || profile?.inviteCode || extraInvite || '').trim().toUpperCase()
    try {
      if (!codeToUse && INVITE_REQUIRED) return showProfileError('Invite code missing — enter the invite code you unlocked with, then try again.', 'invite_required')
      if (!collegeId) return showProfileError('Select your college.', 'college_required')
      if (!departmentId) return showProfileError('Select your department.', 'department_required')
      if (!passoutYear) return showProfileError('Select your passout year.', 'passout_required')
      if (!nickname.trim()) return showProfileError('Tell us what to call you.', 'name_required')
      if (!isValidMobile(mobile)) {
        return showProfileError('Enter a valid 10-digit mobile number — the same one you’ll use for campus WhatsApp.', 'mobile_invalid')
      }
      const data = await saveProfile({
        inviteCode: codeToUse,
        collegeId,
        departmentId,
        passoutYear: Number(passoutYear),
        mobile,
        displayName: nickname.trim().slice(0, 30),
      })
      setProfile(data.user)
      if (data.user?.inviteCode) setInviteCode(data.user.inviteCode)
      track('profile_completed', { college_id: collegeId, department_id: departmentId, passout_year: Number(passoutYear) })
      clearNext()
      go(homeFor(data.user))
    } catch (err) {
      showProfileError(err.message || 'Couldn’t save your profile. Please try again.', err.code || 'profile_save_failed')
    } finally {
      setSubmitting(false)
    }
  }

  /** Edits from the profile page. The invite code is already bound, so it isn't used again. Throws when refused. */
  async function updateProfile(fields) {
    const data = await saveProfile({ ...fields, inviteCode: profile.inviteCode })
    applyMe(data.user)
    track('profile_updated', { college_id: fields.collegeId, department_id: fields.departmentId, passout_year: fields.passoutYear })
  }

  const resumable = quiz.length === QUIZ_LENGTH && answeredCount > 0 && answeredCount < quiz.length

  function startQuiz() {
    clearNext()
    try {
      if (resumable) {
        setError('')
        go(PATHS.quiz)
        return
      }
      const next = selectQuizQuestions(pack.questions)
      if (next.length !== QUIZ_LENGTH) throw new Error(`Expected ${QUIZ_LENGTH} questions, got ${next.length}.`)
      setQuiz(next)
      setAnswers({})
      setIndex(0)
      setBoostIndex(0)
      startQuizTrace()
      track('quiz_started', { question_count: next.length })
      setError('')
      go(PATHS.quiz)
    } catch (err) {
      track('quiz_start_failed', { error: String(err.message || '').slice(0, 80) })
      setError(err.message)
      go(PATHS.intro)
    }
  }

  function answer(value) {
    if (!current) return
    const next = { ...answers, [current.id]: value }
    setAnswers(next)
    const answered = Object.keys(next).length
    if (answered >= quiz.length) {
      track('quiz_completed', { question_count: answered })
      stopQuizTrace({ questions: String(answered) })
      go(PATHS.result)
      return
    }
    if (answered % QUESTIONS_PER_AREA === 0) {
      setBoostIndex(answered / QUESTIONS_PER_AREA - 1)
      track('quiz_milestone', { answered, milestone: answered / QUESTIONS_PER_AREA })
    }
    setIndex((i) => i + 1)
  }

  function quizBack() {
    if (index === 0) go(PATHS.intro)
    else setIndex((i) => Math.max(0, i - 1))
  }

  // A round is QUESTIONS_PER_AREA cards. The tip shows once, on the first card after each round ends.
  const liveTrivia =
    answeredCount > 0 && answeredCount < quiz.length && answeredCount % QUESTIONS_PER_AREA === 0
      ? midBoosts[Math.min(boostIndex, Math.max(0, midBoosts.length - 1))] || null
      : null

  /** Saves the role and opens the main page. Throws when the server refuses. */
  async function chooseRole(roleId, to = PATHS.campus) {
    const { selectedRole } = await saveRole({ roleId, animal: avatarForRole(roleId)?.animal || '' })
    setProfile((p) => (p ? { ...p, selectedRole } : p))
    clearNext()
    track('role_selected', { selected_role: roleId, animal: selectedRole.animal })
    go(to)
  }

  /** From the quiz result: keep the discovery, then take the picked role. */
  async function confirmSelectedRole(roleId) {
    if (!user) return setError('Please sign in again to save your discovery.')
    setConfirmingRole(true)
    setError('')
    try {
      // Without fresh scores this is a result already saved earlier.
      if (scores) {
        const roles = roleProfile.roles.map((r) => ({ id: r.id, name: r.name, key: r.key, score: r.score }))
        await saveDiscovery({ roles, answers, scores })
        setProfile((p) => (p ? { ...p, hasAnswers: true, roles, scores } : p))
      }
      await chooseRole(roleId)
    } catch (err) {
      track('role_select_failed', { error: String(err.message || '').slice(0, 80), code: String(err.code || '').slice(0, 40) })
      setError(err.message || 'Couldn’t save your role choice.')
    } finally {
      setConfirmingRole(false)
    }
  }

  async function onSignOut() {
    track('sign_out')
    await signOut(auth)
    appliedUserRef.current = null
    pendingAuthEvent.current = null
    setProfile(null)
    setAnswers({})
    setQuiz([])
    setIndex(0)
    // the next person on this device must not get these filled in for them
    setCollegeId('')
    setDepartmentId('')
    setPassoutYear('')
    setMobile('')
    setNickname('')
    clearState()
    go(PATHS.landing)
  }

  const value = {
    // data
    pack, colleges, departments, loading, authChecked, error, user, profile,
    inviteCode, inviteLabel, collegeId, departmentId, passoutYear, mobile, nickname, collegeCount, selectedCollege,
    quiz, index, answers, current, answeredCount, boostIndex, liveTrivia, introText, resumable,
    roleProfile, profileReady: Boolean(user) && profileFor === user.uid,
    profileError, retryProfile: () => setProfileTry((n) => n + 1),
    // flags
    submitting, busyAuth, confirmingRole,
    // setters for form fields
    setError, setCollegeId, setDepartmentId, setPassoutYear, setMobile, setNickname,
    // actions
    go, goLogin, goJoin, goDiscover, homeFor, setInviteCode, onCheckInvite, onGoogleAuth, onEmailAuth, onSaveProfile, startQuiz, answer, quizBack,
    chooseRole, confirmSelectedRole, updateProfile, onSignOut,
  }
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
