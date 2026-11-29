/** The role mascots, served from /avatars. */
const ANIMALS = { builders: 'Beaver', hackers: 'Fox', creators: 'Peacock', connectors: 'Dolphin', leaders: 'Wolf', planners: 'Spider' }

export function avatarForRole(roleOrId) {
  const id = roleOrId?.id || roleOrId
  const animal = ANIMALS[id]
  if (!animal) return null
  return { animal, src: `/avatars/${id}-${animal.toLowerCase()}.svg`, alt: `${animal} — ${roleOrId.name || id}` }
}
