export const roleName = (id = '') => id.charAt(0).toUpperCase() + id.slice(1)

/** "Mon, 4 Jan" from a "YYYY-MM-DD" date. */
export const day = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
