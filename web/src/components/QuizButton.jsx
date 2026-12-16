import { ROLES } from '../lib/roles'
import { mascotFor } from '../lib/roleAvatars'
import { Arrow } from '../screens/landing/icons'

/**
 * The quiz call to action: the six role mascots stacked like a hand of cards, a label and a round arrow.
 * On hover the stack fans out and the arrow rolls forward.
 */
export default function QuizButton({ retake = false, onClick, className = '' }) {
  return (
    <button type="button" className={`qz ${className}`} onClick={onClick}>
      <span className="qz-stack" aria-hidden="true">
        {ROLES.map((r, i) => (
          <img key={r.id} src={mascotFor(r.id)} alt="" width="34" height="34" style={{ '--i': i }} className={`r-${r.id}`} />
        ))}
      </span>
      <span className="qz-label">
        <b>{retake ? 'Retake the quiz' : 'Which one are you?'}</b>
        <small>{retake ? '30 questions, see if it changes' : 'Take the 30-question quiz'}</small>
      </span>
      <span className="qz-go" aria-hidden="true"><Arrow /></span>
    </button>
  )
}
