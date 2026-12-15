import LufyLoader from './LufyLoader'

// The yellow Lufy loading scene. `splash` pins it over the page for the
// first-visit intro; the background sits in its own layer so the intro can
// iris it away while Lufy flies off on top.
export default function BootScene({ splash = false, ref }) {
  return (
    <div className={splash ? 'boot is-splash' : 'boot'} ref={ref}>
      <div className="boot-bg" aria-hidden="true">
        <div className="boot-rays" />
      </div>
      <div className="boot-card">
        <div className="boot-hero">
          <LufyLoader size={240} />
        </div>
        <div className="boot-bar" aria-hidden="true"><span /></div>
      </div>
    </div>
  )
}
