// Tile icons for the campus hub, on the same 24px grid and rounded stroke as the landing page icons.
const svg = (children) => (
  <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

/** Discover: find your direction. */
export const Compass = () =>
  svg(<><circle cx="12" cy="12" r="9" /><path d="M15.8 8.2 13.6 13.6 8.2 15.8 10.4 10.4Z" fill="currentColor" /></>)

/** Awards: a trophy. */
export const Trophy = () =>
  svg(<><path d="M8 4h8v5a4 4 0 0 1-8 0Z" /><path d="M8 6H5.5a2.5 2.5 0 0 0 2.9 3.6M16 6h2.5a2.5 2.5 0 0 1-2.9 3.6" /><path d="M12 13v4M9.5 20h5M10 17h4" /></>)

/** Programs: a graduation cap, for the mentorship. */
export const Cap = () =>
  svg(<><path d="M2 9.5 12 5l10 4.5L12 14Z" /><path d="M6 11.7V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.3" /><path d="M22 9.5V15" /></>)
