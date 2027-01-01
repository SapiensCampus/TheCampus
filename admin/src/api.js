import { saveFile } from './download'
import { auth } from './firebase'

const API_BASE = import.meta.env.VITE_API_BASE || ''

async function authHeaders() {
  const user = auth.currentUser
  if (!user) throw new Error('Not signed in')
  const token = await user.getIdToken()
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
}

async function request(path, options = {}) {
  const headers = await authHeaders()
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

export const getMe = () => request('/api/admin/me')

export const listQuestions = () => request('/api/admin/questions')
export const createQuestion = (body) =>
  request('/api/admin/questions', { method: 'POST', body: JSON.stringify(body) })
export const updateQuestion = (id, body) =>
  request(`/api/admin/questions/${id}`, { method: 'PUT', body: JSON.stringify(body) })
export const deleteQuestion = (id) =>
  request(`/api/admin/questions/${id}`, { method: 'DELETE' })
export const batchDeleteQuestions = (ids) =>
  request('/api/admin/questions/batch-delete', { method: 'POST', body: JSON.stringify({ ids }) })
export const importQuestions = (pack, options = {}) =>
  request('/api/admin/questions/import', {
    method: 'POST',
    body: JSON.stringify({ pack, ...options }),
  })

export const listInvites = () => request('/api/admin/invites')
export const createInvite = (body) =>
  request('/api/admin/invites', { method: 'POST', body: JSON.stringify(body) })
export const updateInvite = (code, body) =>
  request(`/api/admin/invites/${encodeURIComponent(code)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })

export const listColleges = () => request('/api/admin/colleges')
export const createCollege = (body) =>
  request('/api/admin/colleges', { method: 'POST', body: JSON.stringify(body) })
export const updateCollege = (id, body) =>
  request(`/api/admin/colleges/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
export const approveCollege = (id, name) =>
  request(`/api/admin/colleges/${encodeURIComponent(id)}/approve`, { method: 'POST', body: JSON.stringify({ name }) })
export const listCollegeStudents = (id) => request(`/api/admin/colleges/${encodeURIComponent(id)}/students`)
export const deleteCollege = (id, students) =>
  request(`/api/admin/colleges/${encodeURIComponent(id)}?students=${students}`, { method: 'DELETE' })
export const createDepartment = (body) =>
  request('/api/admin/departments', { method: 'POST', body: JSON.stringify(body) })
export const updateDepartment = (id, body) =>
  request(`/api/admin/departments/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })

export const getCampus = () => request('/api/admin/campus')
export const updateCampus = (body) =>
  request('/api/admin/campus', { method: 'PUT', body: JSON.stringify(body) })

export const listUsers = ({ limit, cursor }) =>
  request(`/api/admin/users?${new URLSearchParams({ limit, cursor })}`)
export const getUser = (uid) => request(`/api/admin/users/${encodeURIComponent(uid)}`)

export const setUserAccess = (uid, access) =>
  request(`/api/admin/users/${encodeURIComponent(uid)}/access`, { method: 'POST', body: JSON.stringify({ access }) })

export const listPrograms = () => request('/api/admin/programs')
export const saveProgram = (id, body) =>
  request(id ? `/api/admin/programs/${encodeURIComponent(id)}` : '/api/admin/programs', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(body),
  })
export const addTribe = (programId, body) =>
  request(`/api/admin/programs/${encodeURIComponent(programId)}/tribes`, { method: 'POST', body: JSON.stringify(body) })
export const saveTribe = (id, body) =>
  request(`/api/admin/tribes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) })
export const listProgramApplications = (programId) =>
  request(`/api/admin/programs/${encodeURIComponent(programId)}/applications`)
export const listApplications = (tribeId) =>
  request(`/api/admin/tribes/${encodeURIComponent(tribeId)}/applications`)
export const decideApplication = (tribeId, uid, decision) =>
  request(`/api/admin/tribes/${encodeURIComponent(tribeId)}/applications/${encodeURIComponent(uid)}`, {
    method: 'POST',
    body: JSON.stringify({ decision }),
  })
const studentPath = (tribeId, uid) =>
  `/api/admin/tribes/${encodeURIComponent(tribeId)}/applications/${encodeURIComponent(uid)}`
export const reviewGoal = (tribeId, uid, week, body) =>
  request(`${studentPath(tribeId, uid)}/goals/${week}`, { method: 'POST', body: JSON.stringify(body) })
export const confirmShortlist = (tribeId) =>
  request(`/api/admin/tribes/${encodeURIComponent(tribeId)}/shortlist`, { method: 'POST' })
export const addToShortlist = (tribeId, uid) =>
  request(`/api/admin/tribes/${encodeURIComponent(tribeId)}/shortlist/${encodeURIComponent(uid)}`, { method: 'POST' })

export const autoAssignMentors = (tribeId) =>
  request(`/api/admin/tribes/${encodeURIComponent(tribeId)}/assign`, { method: 'POST' })
export const setStudentMentor = (tribeId, uid, mentorEmail) =>
  request(`${studentPath(tribeId, uid)}/mentor`, { method: 'POST', body: JSON.stringify({ mentorEmail }) })

export const setRecognition = (tribeId, uid, body) =>
  request(`${studentPath(tribeId, uid)}/recognition`, { method: 'POST', body: JSON.stringify(body) })

/** Files need the sign-in token, so fetch the bytes and hand them to the browser as a download. */
export async function downloadGoalFile(tribeId, uid, week, fileName) {
  const res = await fetch(`${API_BASE}${studentPath(tribeId, uid)}/goals/${week}/file`, {
    headers: await authHeaders(),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  saveFile(await res.blob(), fileName)
}

export const listNominations = () => request('/api/admin/nominations')
export const reviewNomination = (id, status) =>
  request(`/api/admin/nominations/${encodeURIComponent(id)}/review`, { method: 'POST', body: JSON.stringify({ status }) })

export const getVoting = () => request('/api/admin/voting')
export const saveVotingWindow = (body) => request('/api/admin/voting/window', { method: 'PUT', body: JSON.stringify(body) })
export const saveNominees = (nominees) =>
  request('/api/admin/voting/nominees', { method: 'POST', body: JSON.stringify({ nominees }) })
export const saveNominee = (id, body) =>
  request(`/api/admin/voting/nominee${id ? `/${encodeURIComponent(id)}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) })
export const removeNominee = (id) => request(`/api/admin/voting/nominee/${encodeURIComponent(id)}/remove`, { method: 'POST' })
