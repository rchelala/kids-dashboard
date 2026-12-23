import { useState } from 'react'
import { COLOR_MAP, CHAR_MAP } from './avatars'
import { MOVES, MOVE_BY_ID, moveStyle } from './moves'
import { verseForDate } from '../content/verses'
import BibleBubble from './BibleBubble'
import WorkoutBreak from './WorkoutBreak'

// Hidden test page: open the dashboard with ?moves to play every move on every
// character. No login or data needed.
const POSES = [
  { id: 'idle', label: 'Idle', cls: 'avatar-anim-bob' },
  { id: 'bible-read', label: 'Bible: reading', cls: 'move-bible-read' },
  { id: 'bible-think', label: 'Bible: thinking', cls: 'move-bible-think' },
  { id: 'sleep', label: 'Sleeping', cls: 'avatar-sleep' },
]

export default function MovesDemo() {
  // ?moves=push-ups starts on that move; ?moves=bubble / ?moves=workout open
  // those screens (handy for screenshots).
  const start = new URLSearchParams(window.location.search).get('moves') || 'idle'
  const [current, setCurrent] = useState({ id: MOVE_BY_ID[start] || POSES.some(p => p.id === start) ? start : 'idle', key: 0 })
  const [bubble, setBubble] = useState(start === 'bubble')
  const [workout, setWorkout] = useState(start === 'workout')

  const pose = POSES.find(p => p.id === current.id)
  const move = MOVE_BY_ID[current.id]
  const cls = pose ? pose.cls : `move-${current.id}`
  const play = id => setCurrent({ id, key: Date.now() })

  return (
    <div className="moves-demo">
      <h1>Character moves</h1>
      <div className="moves-demo-chars">
        {Object.entries(CHAR_MAP).map(([type, Char], i) => (
          <div key={type} className="moves-demo-char">
            <div key={current.key} className={cls} style={moveStyle(move)}>
              <Char c={COLOR_MAP[Object.keys(COLOR_MAP)[i]]} />
            </div>
          </div>
        ))}
      </div>
      <div className="moves-demo-buttons">
        {POSES.map(p => (
          <button key={p.id} className={current.id === p.id ? 'on' : ''} onClick={() => play(p.id)}>{p.label}</button>
        ))}
        {MOVES.filter(m => m.kind !== 'reading').map(m => (
          <button key={m.id} className={current.id === m.id ? 'on' : ''} onClick={() => play(m.id)}>
            {m.label}{m.only ? ` (${m.only.join(', ')})` : ''}
          </button>
        ))}
        <button onClick={() => setBubble(true)}>Show verse bubbles</button>
        <button onClick={() => setWorkout(true)}>Workout break</button>
      </div>

      {bubble && <BibleBubble verse={verseForDate(new Date())} onDone={() => setBubble(false)} />}
      {workout && (
        <WorkoutBreak
          CharSvg={CHAR_MAP.cat}
          colors={COLOR_MAP.orange}
          onFinish={() => new Promise(r => setTimeout(() => r({ earned: true }), 500))}
          onClose={() => setWorkout(false)}
        />
      )}
    </div>
  )
}
