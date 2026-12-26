// Student of the Year voting: the times, and what they mean right now. The API decides; this only draws it.

const IST = 'Asia/Kolkata'

/** "before", "open" or "closed" at `at` (milliseconds). */
export function phaseAt({ opensAt, closesAt }, at) {
  if (at < Date.parse(opensAt)) return 'before'
  return at < Date.parse(closesAt) ? 'open' : 'closed'
}

/** "27 Dec, 5 PM" in Indian time, wherever the browser is. */
export function istTime(value) {
  const date = new Date(value)
  const day = date.toLocaleDateString('en-GB', { timeZone: IST, day: 'numeric', month: 'short' })
  const time = date.toLocaleTimeString('en-US', { timeZone: IST, hour: 'numeric', minute: '2-digit' })
  return `${day}, ${time.replace(':00', '').replace(/\s/g, ' ')}`
}

/** Time left as [value, unit] pairs: days only when there are any. */
export function timeLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const days = Math.floor(s / 86400)
  const parts = [[Math.floor((s % 86400) / 3600), 'hrs'], [Math.floor((s % 3600) / 60), 'min'], [s % 60, 'sec']]
  return days ? [[days, days === 1 ? 'day' : 'days'], ...parts] : parts
}
