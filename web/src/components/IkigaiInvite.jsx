// Ikigai: where what you love, what you're good at, what the world needs and what pays overlap.
const PETALS = [
  { key: 'love', cx: 50, cy: 32, fill: 'var(--t-peach)' },
  { key: 'need', cx: 68, cy: 50, fill: 'var(--t-mint)' },
  { key: 'paid', cx: 50, cy: 68, fill: 'var(--t-sky)' },
  { key: 'good', cx: 32, cy: 50, fill: 'var(--t-y)' },
]

/** The way into the quiz: four circles that turn slowly and close in around Lufy when you reach for them. */
export default function IkigaiInvite({ retake = false, onClick, className = '' }) {
  return (
    <button type="button" className={`ik ${className}`} onClick={onClick}>
      <svg className="ik-mark" viewBox="0 0 100 100" aria-hidden="true">
        <g className="ik-orbit">
          {PETALS.map((p) => (
            <circle key={p.key} className={`ik-${p.key}`} cx={p.cx} cy={p.cy} r="27" fill={p.fill} />
          ))}
        </g>
        {/* Lufy sits where the four meet */}
        <image className="ik-lufy" href="/lufy-head.webp" x="27" y="32" width="46" height="36" />
      </svg>
      <span className="ik-label">
        <b>{retake ? 'Look again' : 'Find your ikigai'}</b>
        <small>{retake ? 'Retake the 30 questions' : '30 questions to meet your role'}</small>
      </span>
      <span className="ik-go" aria-hidden="true">→</span>
    </button>
  )
}
