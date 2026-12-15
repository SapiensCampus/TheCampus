import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// The hero's highlighted word cycles through the six community roles. The block
// takes the role's colour and carries that role's mascot beside the word.
const WORDS = [
  { word: 'people', role: '', tone: '#ffd23f', av: '/mascots/codesapiens-lufy.webp' },
  { word: 'builders', role: 'builders', tone: '#ffc59e', av: '/mascots/builders-beaver.webp' },
  { word: 'hackers', role: 'hackers', tone: '#ffb347', av: '/mascots/hackers-fox.webp' },
  { word: 'creators', role: 'creators', tone: '#b8f0a6', av: '/mascots/creators-peacock.webp' },
  { word: 'leaders', role: 'leaders', tone: '#ff9ec4', av: '/mascots/leaders-wolf.webp' },
  { word: 'connectors', role: 'connectors', tone: '#9ed8ff', av: '/mascots/connectors-dolphin.webp' },
  { word: 'planners', role: 'planners', tone: '#e6f07a', av: '/mascots/planners-spider.webp' },
]

// the block is as wide as the word plus the mascot beside it
function fitBlock(el, w) {
  if (!el || !w) return
  const av = el.querySelector('.rw-av')
  const extra = av ? av.offsetWidth + parseFloat(getComputedStyle(av).marginRight) : 0
  const cs = getComputedStyle(el)
  const pad = cs.boxSizing === 'border-box' ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) : 0
  el.style.width = `${w + extra + pad + el.offsetWidth - el.clientWidth}px`
}

export default function RoleWord() {
  const [i, setI] = useState(0)
  const block = useRef(null)
  const sizes = useRef([])

  const held = useRef(false)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t = reduce ? 0 : setInterval(() => {
      if (!document.hidden && !held.current) setI((n) => (n + 1) % WORDS.length)
    }, 2200)
    // hovering a mascot token shows its role and holds it there
    const onRole = (e) => {
      const k = WORDS.findIndex((w) => w.role === e.detail)
      held.current = k > 0
      if (k > 0) setI(k)
    }
    window.addEventListener('rw:role', onRole)
    return () => { clearInterval(t); window.removeEventListener('rw:role', onRole) }
  }, [])

  // the block eases to the width of each new word
  useLayoutEffect(() => {
    const el = block.current
    const w = sizes.current[i]?.getBoundingClientRect().width
    fitBlock(el, w)
    const hero = el?.closest('.sd-hero')
    if (hero) hero.dataset.role = WORDS[i].role
  }, [i])

  useEffect(() => {
    const fit = () => {
      const w = sizes.current[i]?.getBoundingClientRect().width
      fitBlock(block.current, w)
    }
    document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [i])

  const cur = WORDS[i]
  return (
    <span className="rw">
      <span className="rw-sr">people</span>
      <span ref={block} className="nb-block rw-block" style={{ background: cur.tone, '--tone': cur.tone }} aria-hidden="true">
        <span key={`av-${cur.word}`} className="rw-av"><img src={cur.av} alt="" /></span>
        <span key={cur.word} className="rw-word">{cur.word}</span>
      </span>
      {/* hidden copies, measured for the block's width */}
      <span className="rw-sizer" aria-hidden="true">
        {WORDS.map((w, k) => (
          <span key={w.word} ref={(el) => { sizes.current[k] = el }}>{w.word}</span>
        ))}
      </span>
    </span>
  )
}
