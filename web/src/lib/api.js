import { auth } from '../firebase'
import { cachedFetch, peekMemory, readLocal, writeLocal } from './cache'

const API_BASE = import.meta.env.VITE_API_BASE || ''

const PUBLIC_TTL_MS = 10 * 60_000
const STATS_TTL_MS = 60_000
const ROADMAP_TTL_MS = 30 * 60_000

let meInflight = null
let meUid = null
let meCache = null
let meCacheUid = null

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
    error.details = data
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

async function loadPublic(key, path, { force = false } = {}) {
  if (!force) {
    const warm = peekMemory(key, PUBLIC_TTL_MS) || readLocal(key, PUBLIC_TTL_MS)
    if (warm != null) {
      // Soft revalidate so the next visit is fresher without blocking UI.
      cachedFetch(
        `${key}:revalidate`,
        async () => {
          const data = await request(path)
          writeLocal(key, data)
          return data
        },
        { memoryTtlMs: 5_000 }
      ).catch(() => {})
      return warm
    }
  }
  return cachedFetch(
    key,
    async () => {
      const data = await request(path)
      writeLocal(key, data)
      return data
    },
    { memoryTtlMs: PUBLIC_TTL_MS }
  )
}

/** Instant hydrate for boot — memory, then localStorage, no network. */
export function peekQuestions() {
  return peekMemory('questions', PUBLIC_TTL_MS) || readLocal('questions', PUBLIC_TTL_MS)
}

export function peekColleges() {
  return peekMemory('colleges', PUBLIC_TTL_MS) || readLocal('colleges', PUBLIC_TTL_MS)
}

export function fetchQuestions(options) {
  return loadPublic('questions', '/api/questions', options)
}

export function fetchColleges(options) {
  return loadPublic('colleges', '/api/colleges', options)
}

export function checkInvite(code) {
  return request('/api/invites/check', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

export function fetchCollegeStats(collegeId) {
  const id = String(collegeId || '').trim()
  if (!id) return Promise.resolve({ ok: true, collegeId: '', signedUpCount: 0 })
  const key = `college-stats:${id}`
  return cachedFetch(key, () => request(`/api/colleges/${encodeURIComponent(id)}/stats`), {
    memoryTtlMs: STATS_TTL_MS,
  })
}

/** Dedupes concurrent /api/me calls for the same signed-in user. */
export function fetchMe() {
  const user = auth.currentUser
  if (!user) throw new Error('Not signed in')
  if (meCache && meCacheUid === user.uid) return Promise.resolve(meCache)
  if (meInflight && meUid === user.uid) return meInflight
  meUid = user.uid
  meInflight = authRequest('/api/me')
    .then((data) => {
      meCache = data
      meCacheUid = user.uid
      return data
    })
    .finally(() => {
      meInflight = null
    })
  return meInflight
}

export function invalidateMeCache() {
  meInflight = null
  meUid = null
  meCache = null
  meCacheUid = null
}

export function saveProfile(payload) {
  invalidateMeCache()
  return authRequest('/api/me/profile', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function saveDiscovery(payload) {
  invalidateMeCache()
  return authRequest('/api/me/discovery', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function joinWaitlist(payload) {
  return request('/api/waitlist', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchRoadmap(roleId, version) {
  const id = String(roleId || '').trim()
  const ver = version == null || version === '' ? 'latest' : String(version)
  const key = `roadmap:${id}:${ver}`
  const query = version == null || version === '' ? '' : `?version=${encodeURIComponent(version)}`
  const local = peekMemory(key, ROADMAP_TTL_MS) || readLocal(key, ROADMAP_TTL_MS)
  const pending = cachedFetch(
    key,
    async () => {
      const data = await request(`/api/roadmaps/${encodeURIComponent(id)}${query}`)
      writeLocal(key, data)
      return data
    },
    { memoryTtlMs: ROADMAP_TTL_MS }
  )
  if (local) {
    pending.catch(() => {})
    return Promise.resolve(local)
  }
  return pending
}

const post = (path, body = {}) => authRequest(path, { method: 'POST', body: JSON.stringify(body) })

// Mentorship program. Always fresh, never cached.
export const fetchProgram = () => authRequest('/api/me/program')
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
