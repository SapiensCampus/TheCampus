import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import './cursors.css'
import App from './App.jsx'
import { initTelemetry } from './lib/analytics'

// Shared awards links have no # so that link previews can tell the pages apart (see scripts/awards-page.mjs).
// The router reads the part after #, so move the path there.
if (!window.location.hash && /^\/(vote|campus\/awards)(\/|$)/.test(window.location.pathname)) {
  window.history.replaceState(null, '', `/#${window.location.pathname}${window.location.search}`)
}

initTelemetry()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
