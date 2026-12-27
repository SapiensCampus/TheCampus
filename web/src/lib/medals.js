import { ROLES } from './roles'
import { mascotFor } from './roleAvatars'

// Student of the Year runs per year; the back of each medal carries it.
export const AWARD_YEAR = 2026

// Closed for 2026: the awards pages lead to the voting instead. Keep in step with NOMINATIONS_OPEN in functions/nominations.js.
export const NOMINATIONS_OPEN = false

// Each award's medal: a polished rim, a darker body and the glow behind it, in the role's colours.
const METALS = {
  builders: { rim: '#f4d27a', face: '#b88a2a', glow: '#ffc940' },
  hackers: { rim: '#bfe4ff', face: '#4f87b0', glow: '#6cc4ff' },
  creators: { rim: '#ffb9a3', face: '#c0664c', glow: '#ff8a65' },
  connectors: { rim: '#c6f0a8', face: '#5e9a43', glow: '#7ee05a' },
  leaders: { rim: '#ffc0da', face: '#b8527e', glow: '#ff7fb5' },
  planners: { rim: '#ffd79a', face: '#b97c2c', glow: '#ffb347' },
}

export const MEDALS = ROLES.map((r) => ({ id: r.id, image: mascotFor(r.id), metal: METALS[r.id] }))

/** Phones, and tablets held upright: the awards pages stack in one column. The same test is in vote.css and night.css. */
export const isStacked = () => window.matchMedia('(max-width: 760px), (max-width: 1100px) and (orientation: portrait)').matches
