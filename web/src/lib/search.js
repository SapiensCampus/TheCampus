const words = (text) => String(text).toLowerCase().replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(Boolean)

/** Options whose name contains every typed word, or whose initials match ("cse", "ece", "it"). Exact initials come first. */
export function matchOptions(options, query) {
  const typed = words(query)
  if (!typed.length) return options
  const joined = typed.join('')
  const exact = []
  const rest = []
  for (const option of options) {
    const name = words(option.name)
    const flat = name.join('')
    const initials = name.filter((w) => w !== 'and' && w !== 'of').map((w) => w[0]).join('')
    if (initials === joined) exact.push(option)
    else if (initials.startsWith(joined) || typed.every((w) => flat.includes(w))) rest.push(option)
  }
  return [...exact, ...rest]
}
