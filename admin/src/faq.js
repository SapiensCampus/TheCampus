/** The FAQ as admins type it: one block per question, question on the first line, answer below, blank line between. */
export const faqToText = (faq = []) => faq.map(({ q, a }) => `${q}\n${a}`).join('\n\n')

export function textToFaq(text) {
  return String(text)
    .split(/\n\s*\n/)
    .map((block) => {
      const [q, ...rest] = block.trim().split('\n')
      return { q: (q || '').trim(), a: rest.join(' ').trim() }
    })
    .filter((item) => item.q)
}
