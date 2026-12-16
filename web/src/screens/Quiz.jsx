import { useEffect, useRef, useState } from 'react'
import { useSession } from '../lib/session'
import { QUESTIONS_PER_AREA } from '../lib/scoring'
import LufyLoader from '../components/LufyLoader'
import QuizShell from './QuizShell'

// Short, so they fit Lufy's speech bubble
const COACH = [
  'Go with your gut.',
  'No wrong answers.',
  'Interest, not experience.',
  '“Maybe” is fine too.',
  'Imagine just trying it.',
]

// Each answer has a face (public/quiz/faces), a direction to throw the card, and something for Lufy to say
const KINDS = {
  pass: { arrow: '←', say: 'Fair enough.' },
  maybe: { arrow: '↑', say: 'Hmm, curious?' },
  love: { arrow: '→', say: 'Ooh, yes!' },
}
const KEYS = { ArrowLeft: 'pass', ArrowUp: 'maybe', ArrowRight: 'love' }
const THROW = 110 // px of drag that counts as an answer
const REVEAL_MS = 1300 // the pause on the loader between the last answer and the results

const Face = ({ name }) => <img className="qf-face" src={`/quiz/faces/${name}.webp`} alt="" width="256" height="256" draggable="false" />

/**
 * Where you are: six rounds, with the current one opened into its questions.
 * It follows the question on screen, so going back moves it too. Anything behind you can be tapped.
 */
function Progress({ total, index, answered, onJump }) {
  const size = QUESTIONS_PER_AREA
  const now = Math.floor(index / size)
  return (
    <div className="qf-steps" role="group" aria-label={`Question ${index + 1} of ${total}`}>
      {Array.from({ length: Math.round(total / size) }, (_, r) => {
        const first = r * size
        if (r === now) {
          return (
            <span key={r} className="qf-round is-now">
              {Array.from({ length: size }, (_, k) => {
                const n = first + k
                return (
                  <button
                    key={n}
                    type="button"
                    className={`qf-pip${n < answered ? ' is-done' : ''}${n === index ? ' is-here' : ''}`}
                    disabled={n >= index}
                    aria-current={n === index ? 'step' : undefined}
                    aria-label={`Question ${n + 1}`}
                    onClick={() => onJump(n)}
                  />
                )
              })}
            </span>
          )
        }
        const done = answered >= first + size
        return (
          <button
            key={r}
            type="button"
            className={`qf-round${done ? ' is-done' : ''}`}
            disabled={r > now}
            aria-label={`Round ${r + 1}${done ? ', done' : ''}`}
            onClick={() => onJump(first)}
          >
            {done && <svg viewBox="0 0 12 10" aria-hidden="true"><path d="M1.5 5.5l3 3 6-7" /></svg>}
          </button>
        )
      })}
    </div>
  )
}

/** The picture for a question, from public/quiz/<id>.webp. Takes no room until there is one. */
function Art({ id }) {
  const [ready, setReady] = useState(false)
  return (
    <div className="qf-art" hidden={!ready} aria-hidden="true">
      <img src={`/quiz/${id}.webp`} alt="" draggable="false" onLoad={() => setReady(true)} />
    </div>
  )
}

const leaning = ({ x, y }) => (x > 40 ? 'love' : x < -40 ? 'pass' : y < -40 ? 'maybe' : '')

export default function Quiz() {
  const { current, quiz, index, answers, answeredCount, pack, liveTrivia, boostIndex, answer, quizBack, go } = useSession()
  const [picked, setPicked] = useState('') // the kind of answer just given
  const [hover, setHover] = useState('')
  const [drag, setDrag] = useState(null)
  const [finishing, setFinishing] = useState(false)
  const start = useRef(null)
  const timer = useRef(0)

  // Nothing to show (e.g. opened by URL): go back to the intro, which starts or resumes the quiz.
  useEffect(() => {
    if (!current) go('/start/intro', { replace: true })
  }, [current, go])
  useEffect(() => () => clearTimeout(timer.current), [])

  const anchors = pack?.anchors || []
  const kindOf = (anchor) => (KINDS[anchor.face] ? anchor.face : 'maybe')

  // Show the choice land before the next card arrives
  function choose(kind) {
    const anchor = anchors.find((a) => kindOf(a) === kind)
    if (picked || !anchor) return
    setPicked(kind)
    setDrag(null)
    navigator.vibrate?.(12)
    const last = Object.keys({ ...answers, [current.id]: anchor.value }).length >= quiz.length
    timer.current = setTimeout(() => {
      if (last) {
        setFinishing(true)
        timer.current = setTimeout(() => answer(anchor.value), REVEAL_MS)
        return
      }
      setPicked('')
      setHover('')
      answer(anchor.value)
    }, 420)
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const byNumber = anchors[Number(e.key) - 1]
      const kind = byNumber ? kindOf(byNumber) : KEYS[e.key]
      if (kind) {
        e.preventDefault()
        choose(kind)
      } else if (e.key === 'Backspace' && !picked && index > 0) quizBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!current) return null

  const mood = picked || (drag && leaning(drag)) || hover

  const jump = (n) => {
    if (picked) return
    for (let i = index; i > n; i--) quizBack()
  }

  const down = (e) => {
    if (picked) return
    start.current = { x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ x: 0, y: 0 })
  }
  const move = (e) => {
    if (drag) setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y })
  }
  const up = () => {
    if (!drag) return
    const { x, y } = drag
    if (x > THROW) choose('love')
    else if (x < -THROW) choose('pass')
    else if (y < -THROW) choose('maybe')
    else setDrag(null)
  }

  if (finishing) {
    return (
      <div className="ln qf-finish">
        <LufyLoader size={200} label="Working out your role" />
        <p aria-hidden="true">Finding your role…</p>
        <span aria-hidden="true"><i /></span>
      </div>
    )
  }

  return (
    <QuizShell
      band
      say={mood ? KINDS[mood].say : COACH[index % COACH.length]}
      count={`${index + 1} / ${quiz.length}`}
      onBack={index > 0 ? quizBack : () => go('/start/intro')}
      progress={<Progress total={quiz.length} index={index} answered={answeredCount} onJump={jump} />}
    >
      {liveTrivia && (
        <p className="qf-note" key={boostIndex}>
          <strong>{liveTrivia.title}</strong> {liveTrivia.body}
        </p>
      )}

      <div className="qf-deck">
        <article
          key={current.id}
          className={`pf-card qf-card${drag ? ' is-dragging' : ''}${picked ? ` is-gone is-${picked}` : ''}${mood ? ` mood-${mood}` : ''} tone-${index % 4}`}
          style={drag ? { translate: `${drag.x}px ${Math.min(0, drag.y)}px`, rotate: `${drag.x / 22}deg` } : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => setDrag(null)}
        >
          <Art id={current.id} />
          <div className="qf-head" aria-hidden="true">
            <span className="qf-num">Q{index + 1}</span>
            <span className="qf-kicker">{current.scene || 'Would you enjoy this?'}</span>
          </div>
          <div className="qf-text">
            <h1 className="qf-question" aria-live="polite">{current.title}</h1>
            {current.cue && <p className="pf-sub">{current.cue}</p>}
          </div>
          {mood && (
            <span className={`qf-stamp qf-${mood}`} aria-hidden="true">
              {anchors.find((a) => kindOf(a) === mood)?.label}
            </span>
          )}
        </article>
      </div>

      <div className="qf-answers" role="group" aria-label="Would you enjoy this?">
        {anchors.map((a) => {
          const kind = kindOf(a)
          return (
            <button
              key={a.value}
              type="button"
              className={`qf-answer qf-${kind}${mood === kind ? ' is-lit' : ''}${picked === kind ? ' is-picked' : ''}`}
              onClick={() => choose(kind)}
              onPointerEnter={() => setHover(kind)}
              onPointerLeave={() => setHover('')}
              onFocus={() => setHover(kind)}
              onBlur={() => setHover('')}
            >
              <Face name={kind} />
              <strong>{a.label}</strong>
              <small>{a.detail}</small>
              <kbd className="qf-key" aria-hidden="true">{KINDS[kind].arrow}</kbd>
              {picked === kind && (
                <span className="qf-burst" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--n': i }} />)}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <p className="qf-hint">Drag the card, tap a face, or use your arrow keys.</p>
    </QuizShell>
  )
}
