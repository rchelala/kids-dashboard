// Every move the character can do. Each `id` maps to a `.move-{id}` class in
// App.css ("CHARACTER MOVES") that animates the SVG parts from avatars.jsx.
//
// kind:     'workout' | 'silly' | 'reading'
// repMs:    workouts only; one rep. The CSS loops at this speed and the workout
//           break counts reps with it.
// duration: how long a random/tap play lasts before going back to idle.
// only:     limits a move to some characters.
export const MOVES = [
  { id: 'jumping-jacks', label: 'Jumping Jacks', emoji: '⭐', kind: 'workout', repMs: 800,  duration: 4000 },
  { id: 'push-ups',      label: 'Push-Ups',      emoji: '💪', kind: 'workout', repMs: 1200, duration: 4800 },
  { id: 'squats',        label: 'Squats',        emoji: '🦵', kind: 'workout', repMs: 1200, duration: 4800 },
  { id: 'crunches',      label: 'Crunches',      emoji: '🔥', kind: 'workout', repMs: 1200, duration: 4800 },
  { id: 'high-knees',    label: 'High Knees',    emoji: '🏃', kind: 'workout', repMs: 1000, duration: 4000 },
  { id: 'arm-circles',   label: 'Arm Circles',   emoji: '🌀', kind: 'workout', repMs: 1000, duration: 4000 },
  { id: 'toe-touches',   label: 'Toe Touches',   emoji: '🤸', kind: 'workout', repMs: 1400, duration: 4200 },
  { id: 'burpees',       label: 'Burpees',       emoji: '🚀', kind: 'workout', repMs: 2400, duration: 4800 },

  { id: 'sneeze',        label: 'Sneeze',        kind: 'silly', duration: 2400 },
  { id: 'cartwheel',     label: 'Flip',          kind: 'silly', duration: 2000 },
  { id: 'flex',          label: 'Muscle Flex',   kind: 'silly', duration: 2400 },
  { id: 'stretch-yawn',  label: 'Stretch & Yawn', kind: 'silly', duration: 3200 },
  { id: 'tail-chase',    label: 'Tail Chase',    kind: 'silly', duration: 3000, only: ['cat'] },
  { id: 'reboot',        label: 'Reboot',        kind: 'silly', duration: 3200, only: ['robot'] },
  { id: 'boo',           label: 'Boo!',          kind: 'silly', duration: 2400, only: ['ghost'] },
  { id: 'spin-hop',      label: 'Spin Hop',      kind: 'silly', duration: 2000, only: ['mushroom'] },

  // Bible reading has no fixed duration: it ends when the bubbles close.
  { id: 'bible',         label: 'Bible Reading', kind: 'reading' },
]

export const MOVE_BY_ID = Object.fromEntries(MOVES.map(m => [m.id, m]))

export function movesFor(charType) {
  return MOVES.filter(m => !m.only || m.only.includes(charType))
}

export function workoutMoves() {
  return MOVES.filter(m => m.kind === 'workout')
}

// Random move for this character, never the same as the last one.
// Bible reading counts twice so it comes up a little more often.
export function pickRandomMove(charType, lastId) {
  const pool = movesFor(charType).flatMap(m => (m.id === 'bible' ? [m, m] : [m]))
  const choices = pool.filter(m => m.id !== lastId)
  return choices[Math.floor(Math.random() * choices.length)].id
}

// Awake hours: 5:30am - 6:30pm. Outside them the kiosk stops polling the API
// and the character sleeps.
export function isActiveHours(now = new Date()) {
  const minutes = now.getHours() * 60 + now.getMinutes()
  return minutes >= (5 * 60 + 30) && minutes < (18 * 60 + 30)
}

// CSS variables a `.move-{id}` element needs for its timing.
export function moveStyle(move, totalMs) {
  if (!move) return undefined
  const rep = move.repMs || move.duration || 3000
  return { '--rep': `${rep}ms`, '--move-dur': `${totalMs || move.duration || rep}ms` }
}

export function shuffle(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
