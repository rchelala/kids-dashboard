import { useState, useEffect } from 'react'
import confetti from 'canvas-confetti'
import { workoutMoves, moveStyle, shuffle } from './moves'
import { playTick, playSound } from '../utils/sounds'

const REPS = 10
const MOVES_PER_WORKOUT = 5
const READY_MS = 3000
const AUTO_CLOSE_MS = 20000

// Full-screen workout: the character leads 5 moves x 10 reps and Asher copies.
// `onFinish` reports the finished workout and resolves to { earned } (or null
// if it couldn't be saved). Stopping early reports nothing.
export default function WorkoutBreak({ CharSvg, colors, onFinish, onClose }) {
  const [routine] = useState(() => shuffle(workoutMoves()).slice(0, MOVES_PER_WORKOUT))
  const [step, setStep] = useState({ index: 0, phase: 'ready' }) // phase: ready | go | done
  const [rep, setRep] = useState(0)
  const [result, setResult] = useState(null) // 'earned' | 'fun' | 'error'
  const move = routine[step.index]

  // "Get ready" pause before each move.
  useEffect(() => {
    if (step.phase !== 'ready') return
    const id = setTimeout(() => {
      setRep(0)
      setStep(s => ({ ...s, phase: 'go' }))
    }, READY_MS)
    return () => clearTimeout(id)
  }, [step])

  // Count reps in time with the animation.
  useEffect(() => {
    if (step.phase !== 'go') return
    let n = 0
    const id = setInterval(() => {
      n += 1
      setRep(n)
      playTick()
      if (n >= REPS) {
        clearInterval(id)
        setStep(s => (s.index + 1 < routine.length ? { index: s.index + 1, phase: 'ready' } : { ...s, phase: 'done' }))
      }
    }, move.repMs)
    return () => clearInterval(id)
  }, [step])

  // Finished: celebrate, report it, close by itself after a while.
  useEffect(() => {
    if (step.phase !== 'done') return
    let alive = true
    playSound('powerup')
    confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } })
    Promise.resolve(onFinish?.())
      .then(r => alive && setResult(r ? (r.earned ? 'earned' : 'fun') : 'error'))
      .catch(() => alive && setResult('error'))
    const id = setTimeout(onClose, AUTO_CLOSE_MS)
    return () => {
      alive = false
      clearTimeout(id)
      confetti.reset()
    }
  }, [step.phase])

  return (
    <div className="workout-overlay" role="dialog" aria-modal="true" aria-label="Workout break">
      <div className="workout-top">
        <div className="workout-title">💪 Workout Break</div>
        <div className="workout-dots">
          {routine.map((m, i) => (
            <span
              key={m.id}
              className={`workout-dot${i < step.index || step.phase === 'done' ? ' done' : ''}${i === step.index && step.phase !== 'done' ? ' now' : ''}`}
            />
          ))}
        </div>
        <button className="workout-stop" onClick={onClose}>
          {step.phase === 'done' ? 'Close' : 'Stop'}
        </button>
      </div>

      {step.phase === 'ready' && (
        <div className="workout-stage">
          <div className="workout-label">Get ready: {move.emoji} {move.label}!</div>
          <div className="workout-figure avatar-anim-bob"><CharSvg c={colors} /></div>
          <div className="workout-sub">Move {step.index + 1} of {routine.length}</div>
        </div>
      )}

      {step.phase === 'go' && (
        <div className="workout-stage">
          <div className="workout-label">{move.emoji} {move.label}</div>
          <div key={step.index} className={`workout-figure move-${move.id}`} style={moveStyle(move, move.repMs * REPS)}>
            <CharSvg c={colors} />
          </div>
          <div className="workout-count"><b>{rep}</b> of {REPS}</div>
        </div>
      )}

      {step.phase === 'done' && (
        <div className="workout-stage">
          <div className="workout-label">🎉 Awesome job!</div>
          <div className="workout-figure avatar-anim-dance"><CharSvg c={colors} /></div>
          <div className="workout-sub workout-result">
            {result === 'earned' && 'Go tell Dad so he can approve your stars ⭐'}
            {result === 'fun' && "This one's just for fun! You already earned today's workout stars."}
            {result === 'error' && "Couldn't save it. Go tell Dad anyway!"}
          </div>
        </div>
      )}
    </div>
  )
}
