import './lufy-loader.css'

// Lufy loader: the Lufy head render with tinted lenses laid over its glasses.
// Lens coordinates are pixels of the original
// 1902x1565 render; /lufy-head.webp is that render cropped at (69, 3) to
// 1783x1381, so the SVG viewBox starts there and the boxes still line up.

const LENSES = [
  { x: 530, y: 648, w: 330, h: 254 },
  { x: 1076, y: 648, w: 333, h: 254 },
]

export default function LufyLoader({ size = 260, label = 'Loading' }) {
  return (
    <div className="lufy-loader" style={{ '--size': `${size}px` }} role="status" aria-label={label}>
      <div className="lufy-stage" aria-hidden="true">
        <div className="lufy-shadow" />
        <div className="lufy-face">
          <img src="/lufy-head.webp" alt="" draggable="false" />
          <svg viewBox="69 3 1783 1381" className="lufy-shades">
            <defs>
              <linearGradient id="lufy-tint" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#2b2d33" />
                <stop offset="0.55" stopColor="#0d0e11" />
                <stop offset="1" stopColor="#050506" />
              </linearGradient>
              <linearGradient id="lufy-glint" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <clipPath id="lufy-lens-clip">
                {LENSES.map((l) => (
                  <rect key={l.x} x={l.x} y={l.y} width={l.w} height={l.h} rx="62" />
                ))}
              </clipPath>
            </defs>
            {LENSES.map((l) => (
              <rect key={l.x} x={l.x} y={l.y} width={l.w} height={l.h} rx="62" fill="url(#lufy-tint)" />
            ))}
            <g clipPath="url(#lufy-lens-clip)">
              {/* soft fixed reflection across the top of each lens */}
              {LENSES.map((l) => (
                <rect key={l.x} x={l.x + 40} y={l.y + 26} width={l.w - 80} height="34" rx="17" fill="#fff" opacity="0.14" />
              ))}
              {/* moving shine */}
              <g className="lufy-glint">
                <rect x="0" y="560" width="150" height="440" fill="url(#lufy-glint)" transform="skewX(-22)" />
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  )
}
