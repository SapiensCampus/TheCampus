import { useEffect, useRef, useState } from 'react'
import { useSession } from '../lib/session'
import BootScene from './BootScene'

// Opening intro: the Lufy loader plays, then Lufy flies into the header logo
// while the yellow irises shut onto it. It plays once per tab: sessionStorage
// keeps the flag through refreshes and drops it when the tab is closed, so
// coming back to the site later plays it again. A hard refresh plays it too.
const KEY = 'sc-intro-seen'
const MIN_MS = 1900 // let the loader read before it leaves
const CAP_MS = 6000 // never hold the page longer than this

// Browsers don't say whether a reload was hard (Cmd/Ctrl+Shift+R), so read it
// from the network: a normal reload takes some of our own files from the cache
// or revalidates them (304: fewer bytes moved than the file holds), while a hard
// reload downloads every one of them in full.
function hardReload() {
  try {
    const nav = performance.getEntriesByType('navigation')[0]
    if (!nav || nav.type !== 'reload') return false
    const own = performance
      .getEntriesByType('resource')
      .filter((r) => r.name.startsWith(location.origin) && r.encodedBodySize > 0)
    return own.length > 0 && own.every((r) => r.transferSize > r.encodedBodySize)
  } catch {
    return false
  }
}

function alreadySeen() {
  try {
    if (hardReload()) return false
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return true
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    /* private mode: it just plays again next time */
  }
}

// the Lufy logo in the page header, if one is on screen
function findLogo() {
  return [...document.querySelectorAll('img[src="/lufy-icon.webp"]')].find((img) => {
    if (img.closest('.boot')) return false
    const r = img.getBoundingClientRect()
    return r.width > 0 && r.top >= 0 && r.top < 160
  })
}

async function playExit(root, reveal) {
  const bg = root.querySelector('.boot-bg')
  const card = root.querySelector('.boot-card')
  const hero = root.querySelector('.boot-hero')
  const bar = root.querySelector('.boot-bar')
  const fill = bar.querySelector('span')

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reveal()
    await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished
    return
  }

  // 1. top the bar up and drop it away
  const from = getComputedStyle(fill).width
  fill.getAnimations().forEach((a) => a.pause())
  await fill.animate([{ width: from }, { width: '100%' }], {
    duration: 300, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards',
  }).finished
  bar.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(10px) scale(0.9)' }], {
    duration: 220, easing: 'ease-in', fill: 'forwards',
  })

  // 2. Lufy pops
  await hero.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], {
    duration: 200, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards',
  }).finished

  // 3. fly into the logo while the yellow irises shut on the same spot, and
  // let the page's hero start its entrance as it is uncovered
  reveal()
  const logo = findLogo()
  const h = hero.getBoundingClientRect()
  const hx = h.left + h.width / 2
  const hy = h.top + h.height / 2
  let tx = window.innerWidth / 2
  let ty = window.innerHeight / 2
  let s = 0.15
  if (logo) {
    const r = logo.getBoundingClientRect()
    tx = r.left + r.width / 2
    ty = r.top + r.height / 2
    s = (r.width * 1.25) / (h.width / 1.08)
  }
  const zoom = parseFloat(getComputedStyle(card).zoom) || 1 // card is zoomed on wide screens
  const dx = (tx - hx) / zoom
  const dy = (ty - hy) / zoom
  const dur = 760
  const fly = hero.animate(
    [
      { transform: 'translate(0, 0) scale(1.08) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 50}px) scale(${(1.08 + s) / 2}) rotate(-10deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(0deg)`, opacity: 1, offset: 0.88 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s * 0.9}) rotate(0deg)`, opacity: 0 },
    ],
    { duration: dur, easing: 'cubic-bezier(0.5, 0, 0.25, 1)', fill: 'forwards' },
  )
  const iris = bg.animate(
    [
      { clipPath: `circle(150vmax at ${tx}px ${ty}px)` },
      { clipPath: `circle(0px at ${tx}px ${ty}px)` },
    ],
    { duration: dur, delay: 40, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' },
  )
  await Promise.all([fly.finished, iris.finished])

  // 4. the logo takes the landing
  logo?.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-8deg)' }, { transform: 'scale(1)' }],
    { duration: 420, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' },
  )
}

// While the intro is up the page's own entrance animations are held paused
// (see .splash-hold in App.css), so the hero animates in as it is revealed.
function hold(on) {
  document.documentElement.classList.toggle('splash-hold', on)
}

export default function Splash() {
  const [show, setShow] = useState(() => {
    const play = !alreadySeen()
    if (play) hold(true) // set before the first paint so nothing starts early
    return play
  })
  const { loading, authChecked } = useSession()
  const [minDone, setMinDone] = useState(false)
  const [loaded, setLoaded] = useState(() => document.readyState === 'complete')
  const [capped, setCapped] = useState(false)
  const root = useRef(null)
  const started = useRef(false)

  useEffect(() => {
    if (!show) return
    const html = document.documentElement
    html.classList.add('splash-lock')
    if (!started.current) hold(true)
    const min = setTimeout(() => setMinDone(true), MIN_MS)
    const cap = setTimeout(() => setCapped(true), CAP_MS)
    const onLoad = () => setLoaded(true)
    window.addEventListener('load', onLoad)
    return () => {
      clearTimeout(min)
      clearTimeout(cap)
      window.removeEventListener('load', onLoad)
      html.classList.remove('splash-lock')
      hold(false)
    }
  }, [show])

  const ready = capped || (loaded && !loading && authChecked)
  useEffect(() => {
    if (!show || !minDone || !ready || started.current || !root.current) return
    started.current = true
    playExit(root.current, () => hold(false))
      .catch(() => {})
      .finally(() => {
        markSeen()
        setShow(false)
      })
  }, [show, minDone, ready])

  if (!show) return null
  return <BootScene splash ref={root} />
}
