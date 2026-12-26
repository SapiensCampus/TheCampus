import { auth } from '../firebase'

const API_BASE = import.meta.env.VITE_API_BASE || ''

async function request(path, options = {}) {
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    })
  } catch (err) {
    const error = new Error(err.message || 'Network error — check your connection and try again')
    error.code = 'network_error'
    throw error
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`)
    error.code = data.code || `http_${res.status}`
    error.status = res.status
    throw error
  }
  return data
}

async function authRequest(path, options = {}) {
  const user = auth.currentUser
  if (!user) throw new Error('Not signed in')
  const token = await user.getIdToken()
  return request(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  })
}

const CACHE_MS = 10 * 60_000

/** The last copy saved in this browser, so the app can boot before the network answers. */
function saved(key) {
  try {
    const hit = JSON.parse(localStorage.getItem(`sc-cache:${key}`))
    return Date.now() - hit.at < CACHE_MS ? hit.value : null
  } catch {
    return null
  }
}

async function loadPublic(key) {
  const value = await request(`/api/${key}`)
  try {
    localStorage.setItem(`sc-cache:${key}`, JSON.stringify({ at: Date.now(), value }))
  } catch {
    // private mode / quota
  }
  return value
}

export const peekQuestions = () => saved('questions')
export const peekColleges = () => saved('colleges')
export const fetchQuestions = () => loadPublic('questions')
export const fetchColleges = () => loadPublic('colleges')

export function checkInvite(code) {
  return request('/api/invites/check', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

export const fetchCollegeStats = (id) => request(`/api/colleges/${encodeURIComponent(id)}/stats`)
export const fetchMe = () => authRequest('/api/me')
export const fetchMentorship = () => request('/api/mentorship')
export const fetchMyInvite = () => authRequest('/api/me/invite')

const post = (path, body = {}) => authRequest(path, { method: 'POST', body: JSON.stringify(body) })
export const saveProfile = (body) => post('/api/me/profile', body)
export const saveDiscovery = (body) => post('/api/me/discovery', body)
export const saveRole = (body) => post('/api/me/role', body)

// Mentorship program. Always fresh, never cached.
export const fetchPrograms = () => authRequest('/api/me/programs')
export const fetchProgram = (id) => authRequest(`/api/me/program?id=${encodeURIComponent(id)}`)
export const claimCertificate = (tribeId, body) =>
  post(`/api/me/program/${encodeURIComponent(tribeId)}/certificate`, body)
export const verifyCertificate = (id) => request(`/api/certificates/${encodeURIComponent(id)}`)
export const fetchMentorHome = () => authRequest('/api/me/mentor')
const mentorGoal = (tribeId, uid, week) =>
  `/api/me/mentor/${encodeURIComponent(tribeId)}/${encodeURIComponent(uid)}/goals/${week}`
export const reviewAsMentor = (tribeId, uid, week, body) => post(mentorGoal(tribeId, uid, week), body)
export const applyToProgram = (body) => post('/api/me/program/apply', body)
const goalPath = (tribeId, week) => `/api/me/program/${encodeURIComponent(tribeId)}/goals/${week}`
export const sendGoalLink = (tribeId, week, link) => post(goalPath(tribeId, week), { link })
export const sendGoalFile = (tribeId, week, file) =>
  authRequest(`${goalPath(tribeId, week)}/file?name=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  })

/** A student's file needs the sign-in token, so fetch the bytes and hand them to the browser. */
export async function downloadAsMentor(tribeId, uid, week, fileName) {
  const user = auth.currentUser
  if (!user) throw new Error('Not signed in')
  const res = await fetch(`${API_BASE}${mentorGoal(tribeId, uid, week)}/file`, {
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await res.blob())
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// Student of the Year
export const fetchNominations = () => authRequest('/api/me/nominations')
export const saveNomination = (body) => post('/api/me/nominations', body)
export const fetchVotingTimes = () => request('/api/voting')
export const fetchBallot = () => authRequest('/api/me/voting')
export const castVote = (nomineeId) => post('/api/me/voting', { nomineeId })
