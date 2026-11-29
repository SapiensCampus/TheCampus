const RIASEC_KEYS = ['R', 'I', 'A', 'S', 'E', 'C']
export const QUESTIONS_PER_AREA = 5
export const QUIZ_LENGTH = RIASEC_KEYS.length * QUESTIONS_PER_AREA

/**
 * Always return exactly 30 questions: 5 per RIASEC area.
 * If an area has more than 5, randomly sample 5.
 * Final list is shuffled so students see a random order.
 */
export function selectQuizQuestions(questions, rng = Math.random) {
  const list = Array.isArray(questions) ? questions : []
  const selected = []

  for (const key of RIASEC_KEYS) {
    const pool = list.filter((q) => q.area === key)
    if (pool.length < QUESTIONS_PER_AREA) {
      throw new Error(
        `Need at least ${QUESTIONS_PER_AREA} active questions for ${key} (found ${pool.length}).`
      )
    }
    selected.push(...shuffle(pool, rng).slice(0, QUESTIONS_PER_AREA))
  }

  return shuffle(selected, rng)
}

export function scoreAnswers(questions, answers) {
  return Object.fromEntries(
    RIASEC_KEYS.map((k) => [
      k,
      questions
        .filter((q) => q.area === k)
        .reduce((sum, q) => sum + (Number(answers[q.id]) || 0), 0),
    ])
  )
}

export function toRole(key, score, meta = {}) {
  return { key, score, id: meta.id || key, name: meta.name || key, blurb: meta.blurb || '' }
}

export function profileOf(roles) {
  return { roles, title: roles.map((r) => r.name).join(' · ') || 'Still exploring' }
}

/**
 * Map RIASEC scores to one or two gamified roles (Builders, Hackers, …).
 * A second role joins only when its score is close to the top one.
 * Keeps RIASEC internal; UI should show role names only.
 */
export function resolveRoles(scores, roleMap = {}) {
  const [first, second] = RIASEC_KEYS.map((key) => ({ key, score: Number(scores?.[key]) || 0 }))
    .filter((r) => r.score > 0 && roleMap[r.key])
    .sort((a, b) => b.score - a.score)
  const close = second && second.score >= Math.max(3, first.score - 3)
  const picked = [first, close && second].filter(Boolean)
  return profileOf(picked.map((r) => toRole(r.key, r.score, roleMap[r.key])))
}

function shuffle(list, rng = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
