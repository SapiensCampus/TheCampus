export const showDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export function addDays(date, days) {
  if (!date) return ''
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const roleName = (id) => id.charAt(0).toUpperCase() + id.slice(1)

/** The role mascots, the same files the student app shows. */
const ANIMALS = { builders: 'beaver', hackers: 'fox', creators: 'peacock', connectors: 'dolphin', leaders: 'wolf', planners: 'spider' }
export const roleAvatar = (id) => `/mascots/${id}-${ANIMALS[id]}.webp`

export const weekReady = (w) => Boolean(w.goal && w.passCriteria)

/** Where a program stands today. Students can apply up to and including the start date. */
export function programPhase({ startDate, endDate }, today = new Date().toLocaleDateString('en-CA')) {
  if (today <= startDate) return 'Taking applications'
  return today <= endDate ? 'Running' : 'Finished'
}
