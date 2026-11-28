export const showDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export function addDays(date, days) {
  if (!date) return ''
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const roleName = (id) => id.charAt(0).toUpperCase() + id.slice(1)

export const weekReady = (w) => Boolean(w.goal && w.passCriteria)
