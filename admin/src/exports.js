/** Admin downloads and ready-to-send messages. Plain functions so they can be tested with Node. */
import { roleName } from './dates.js'

export const STUDENT_APP = 'https://sapienscampus-97b6a.web.app'


export function counts(rows) {
  const joined = rows.filter((r) => r.status === 'approved')
  return {
    joined: joined.length,
    active: joined.filter((r) => Object.keys(r.goals).length > 0).length,
    shortlisted: joined.filter((r) => r.track === 'mentored').length,
    completed: joined.filter((r) => r.completed).length,
  }
}

/** Quotes every cell. Student-typed text that looks like a formula is kept as text in spreadsheets. */
function cell(value) {
  const text = String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function toCsv(rows) {
  const columns = {
    Name: (r) => r.name,
    Email: (r) => r.email,
    Mobile: (r) => r.mobile,
    College: (r) => r.collegeId,
    'Invited by': (r) => r.invitedBy,
    Path: (r) => r.pathTitle,
    Status: (r) => r.status,
    Track: (r) => r.track,
    Mentor: (r) => r.mentorEmail,
    ...Object.fromEntries([1, 2, 3, 4].map((n) => [`Week ${n}`, (r) => r.goals[n]?.status])),
    Completed: (r) => (r.completed ? 'yes' : 'no'),
    'Certificate ID': (r) => r.certificate?.id,
    'Certificate name': (r) => r.certificate?.name,
    'Certificate revoked': (r) => (r.certificate?.revoked ? 'yes' : ''),
    'Goodies sent': (r) => r.goodiesSentAt,
    'Campus admission': (r) => r.admittedAt,
    Address: (r) => r.address,
    'Why this role': (r) => r.why,
  }
  const lines = [Object.keys(columns), ...rows.map((r) => Object.values(columns).map((get) => get(r)))]
  return lines.map((line) => line.map(cell).join(',')).join('\r\n')
}

export const MESSAGE_KINDS = [
  ...[1, 2, 3, 4].map((n) => ({ id: `week${n}`, label: `Week ${n} start` })),
  { id: 'shortlist', label: 'Shortlist result' },
  { id: 'completion', label: 'Completion' },
]

/** Who should get a message of this kind, and the text for each of them. */
export function messages(kind, tribe, rows) {
  const role = roleName(tribe.roleId)
  const program = `${STUDENT_APP}/#/program`
  const joined = rows.filter((r) => r.status === 'approved')
  const to = (list, body) => list.map((row) => ({ row, text: `Hi ${row.name || 'there'}, ${body(row)} ${program}` }))

  if (kind === 'shortlist') {
    if (!tribe.shortlistedAt) return []
    return to(joined, (r) => {
      if (r.track !== 'mentored') {
        return `mentor weeks in the ${role} tribe went to students with both goals approved. Weeks 3 and 4 are open for you to read, and you can apply to the next tribe.`
      }
      const mentor = tribe.mentors.find((m) => m.email === r.mentorEmail)
      const who = mentor ? ` Your mentor is ${mentor.name}.${mentor.meet ? ` ${mentor.meet}` : ''}` : ''
      return `you’re in for the mentor weeks of the ${role} tribe.${who}`
    })
  }
  if (kind === 'completion') {
    return to(joined.filter((r) => r.completed), () => `congratulations on finishing the ${role} tribe. Open My Program for your certificate.`)
  }
  const week = Number(kind.slice(4))
  const list = week > 2 ? joined.filter((r) => r.track === 'mentored') : joined
  return to(list, () => `week ${week} of your ${role} tribe is open: ${tribe.weeks[week - 1].goal}.`)
}

/** WhatsApp chat with the text filled in. Mobiles are stored as 10 Indian digits. */
export const whatsappLink = (mobile, text) => `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}`
