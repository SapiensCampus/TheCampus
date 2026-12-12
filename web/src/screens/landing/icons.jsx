// Small inline icons for the landing page, drawn on a 24px grid with a 2px stroke.
const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
}

export function Arrow({ dir = 'right' }) {
  return (
    <svg {...base} style={dir === 'left' ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

export function ArrowUpRight() {
  return (
    <svg {...base} width={16} height={16}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}

export function Instagram() {
  return (
    <svg {...base} width={22} height={22}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  )
}

export function Linkedin() {
  return (
    <svg {...base} width={22} height={22}>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 10.5V16M8 7.6v.1M12 16v-3.2c0-1.4.9-2.3 2.1-2.3s2 .9 2 2.3V16M12 10.5V16" />
    </svg>
  )
}

/** Four-point sparkle, filled. */
export function Sparkle({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 1c.6 5.6 3.4 8.4 11 11-7.6 2.6-10.4 5.4-11 11-.6-5.6-3.4-8.4-11-11 7.6-2.6 10.4-5.4 11-11Z" fill="currentColor" />
    </svg>
  )
}
