import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './cursors.css'
import App from './App.jsx'
import { initTelemetry } from './lib/analytics'

// Addresses used to look like /#/vote. Old links still open the right page: the part after # becomes the path.
// (A second slash would point at another site, so those are left alone.)
const cleanPath = () => {
  const { hash, search } = window.location
  if (!/^#\/(?![/\\])/.test(hash)) return ''
  return hash.slice(1) + (hash.includes('?') ? '' : search)
}
if (cleanPath()) window.history.replaceState(null, '', cleanPath())
// an old link pasted into a tab that already has the site open
window.addEventListener('hashchange', () => {
  if (cleanPath()) window.location.replace(cleanPath())
})

initTelemetry()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
