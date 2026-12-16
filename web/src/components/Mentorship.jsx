import { useEffect, useState } from 'react'
import { fetchMentorship } from '../lib/api'

/**
 * What the mentorship is, in one place: the journey on /discover and the FAQ on /discover, the quiz result and home.
 * Admins set the name, pitch and FAQ on each program; the newest program's wording wins. These are the defaults.
 */
const DEFAULTS = {
  name: 'MentorSapiens',
  tagline: 'A free 4-week mentorship for your role: two weeks at your own pace, then two with a mentor.',
}

// [when, title, text, picture]
const JOURNEY = (name) => [
  ['5 minutes', 'Take the quiz', 'Find the role that fits your interests.', '/campus/compass.webp'],
  ['Before the start', `Apply to ${name}`, 'Join your role’s tribe with a short reason.', '/lufy-head.webp'],
  ['Weeks 1–2', 'Build the foundation', 'One goal a week, at your own pace. Our team reviews what you send.', '/campus/cap.webp'],
  ['Weeks 3–4', 'Work with a mentor', 'Shortlisted students get a mentor and finish a portfolio piece.', '/mascots/lufy-varsity.webp'],
  ['The finish', 'Closer to your ikigai', 'Certificate, goodies and a place in the campus community.', '/campus/award.webp'],
]

const FAQ = [
  [
    'What do I get?',
    'A portfolio-ready piece of work for your role, feedback from a mentor, a certificate anyone can verify, goodies, and a place in the campus WhatsApp community.',
  ],
  [
    'Who mentors me?',
    'Alumni and working professionals from the SapiensCampus community, in your role’s field. Mentoring is online: they review what you send and reply with written feedback.',
  ],
  [
    'How much time does it take?',
    'About 5–8 hours a week, for 4 weeks. No fixed class times: each week has one goal and a deadline, and you send a link or a file when it’s done.',
  ],
  [
    'Who gets a mentor?',
    'Everyone whose week 1 and week 2 goals are approved by the week 2 deadline, up to the mentor seats. Others can finish weeks 3–4 on their own, without a certificate.',
  ],
  [
    'Can I switch roles midway?',
    'No. Your role is fixed from when you apply until the program ends. Start with the one you most want to try; you can switch for the next program.',
  ],
  ['Does it cost anything?', 'No. SapiensCampus is student-run and non-profit.'],
].map(([q, a]) => ({ q, a }))

let loading = null // one request per page load, shared by every screen

/** The wording to show: the admin's, field by field, else the defaults. Defaults show while it loads. */
export function useMentorship() {
  const [saved, setSaved] = useState(null)
  useEffect(() => {
    let alive = true
    loading ||= fetchMentorship().catch(() => ((loading = null), {}))
    loading.then((data) => alive && setSaved(data))
    return () => {
      alive = false
    }
  }, [])
  return {
    name: saved?.name || DEFAULTS.name,
    tagline: saved?.tagline || DEFAULTS.tagline,
    faq: saved?.faq?.length ? saved.faq : FAQ,
  }
}

export function Journey() {
  const { name } = useMentorship()
  return (
    <ol className="mj">
      {JOURNEY(name).map(([when, title, text, picture], i) => (
        <li key={title} style={{ '--i': i }}>
          <span className="mj-art" aria-hidden="true">
            <img src={picture} alt="" loading="lazy" />
          </span>
          <span className="mj-when">{when}</span>
          <strong>{title}</strong>
          <p>{text}</p>
          <span className="mj-num" aria-hidden="true">{i + 1}</span>
        </li>
      ))}
    </ol>
  )
}

export function MentorshipFaq() {
  const { faq } = useMentorship()
  return (
    <div className="faq">
      {faq.map(({ q, a }, i) => (
        <details key={q} name="mentorship-faq" open={i === 0 || undefined}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  )
}

/** The FAQ beside its own heading, so wide screens are not left half empty. */
export function FaqSection({ title }) {
  return (
    <div className="mfaq">
      <div className="mfaq-side">
        <h3 className="dv-faq-h">{title}</h3>
        <p>The things students ask before they apply.</p>
        <img src="/lufy-head.webp" alt="" loading="lazy" />
      </div>
      <MentorshipFaq />
    </div>
  )
}
