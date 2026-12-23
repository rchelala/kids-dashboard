import { useState, useEffect, useRef, useCallback } from 'react'
import { COLOR_MAP, CHAR_MAP, IDLE_ANIM } from './avatars'
import { MOVE_BY_ID, pickRandomMove, isActiveHours, moveStyle } from './moves'
import { verseForDate } from '../content/verses'
import { localDateKey } from '../utils/dates'
import AvatarPicker from './AvatarPicker'
import BibleBubble from './BibleBubble'
import WorkoutBreak from './WorkoutBreak'

const AUTO_MIN_MS = 8 * 60 * 1000
const AUTO_MAX_MS = 12 * 60 * 1000
const QUIET_BEFORE_AUTO_MS = 2 * 60 * 1000 // nobody touched the screen for this long
const DOUBLE_TAP_MS = 300
const REACTIONS = ['cheer', 'dance', 'wave'] // chore/login reactions outrank moves

function loadAvatar(kidId) {
  try { return JSON.parse(localStorage.getItem(`avatar_${kidId}`)) } catch { return null }
}

function saveAvatar(kidId, avatar) {
  try { localStorage.setItem(`avatar_${kidId}`, JSON.stringify(avatar)) } catch {}
}

function bibleReadToday(kidId) {
  try { return localStorage.getItem(`bibleRead_${kidId}`) === localDateKey() } catch { return false }
}

function markBibleRead(kidId) {
  try { localStorage.setItem(`bibleRead_${kidId}`, localDateKey()) } catch {}
}

export default function AvatarCharacter({
  kidId, alarmActive, choreState, lastChoreAt, justLoggedIn, alarmDismissedAt, onWorkoutDone
}) {
  const [avatar, setAvatar] = useState(() => loadAvatar(kidId) || { type: 'mushroom', color: 'purple' })
  const [isFirstChoice, setIsFirstChoice] = useState(() => !loadAvatar(kidId))
  const [showPicker, setShowPicker] = useState(false)
  const [visualState, setVisualState] = useState('idle')
  const [move, setMove] = useState(null) // { id, key } while a move plays
  const [biblePhase, setBiblePhase] = useState('read')
  const [night, setNight] = useState(() => !isActiveHours())
  const [showWorkout, setShowWorkout] = useState(false)

  const cheerTimerRef = useRef(null)
  const danceShownRef = useRef(false) // prevents dance replaying while choreState stays 'all'
  const moveTimerRef = useRef(null)
  const tapTimerRef = useRef(null)
  const lastMoveIdRef = useRef(null)
  const lastTouchRef = useRef(0)

  // Read by timers, which would otherwise see stale values.
  const live = useRef({})
  live.current = { avatar, visualState, move, showPicker, showWorkout }

  // Reload avatar when kid switches
  useEffect(() => {
    const saved = loadAvatar(kidId)
    setAvatar(saved || { type: 'mushroom', color: 'purple' })
    setIsFirstChoice(!saved)
    danceShownRef.current = false
  }, [kidId])

  // Reaction state machine — priority order matches spec
  useEffect(() => {
    clearTimeout(cheerTimerRef.current)
    cheerTimerRef.current = null

    if (alarmActive) {
      danceShownRef.current = false
      setVisualState('dodge')
    } else if (lastChoreAt && (Date.now() - lastChoreAt) < 2000) {
      setVisualState('cheer')
      const remaining = 2000 - (Date.now() - lastChoreAt)
      cheerTimerRef.current = setTimeout(() => {
        if (choreState === 'all') setVisualState('dance')
        else if (choreState === 'none') setVisualState('sad')
        else setVisualState('idle')
      }, remaining)
    } else if (choreState === 'all') {
      if (!danceShownRef.current) {
        danceShownRef.current = true
        setVisualState('dance')
        cheerTimerRef.current = setTimeout(() => setVisualState('idle'), 1500)
      } else {
        setVisualState('idle')
      }
    } else {
      danceShownRef.current = false
      if (justLoggedIn)               setVisualState('wave')
      else if (choreState === 'none') setVisualState('sad')
      else                            setVisualState('idle')
    }

    return () => clearTimeout(cheerTimerRef.current)
  }, [alarmActive, choreState, lastChoreAt, justLoggedIn])

  // ── Moves ────────────────────────────────────────────────────────────────

  const stopMove = useCallback(() => {
    clearTimeout(moveTimerRef.current)
    setMove(null)
  }, [])

  const playMove = useCallback(id => {
    clearTimeout(moveTimerRef.current)
    lastMoveIdRef.current = id
    if (id === 'bible') {
      markBibleRead(kidId)
      setBiblePhase('read')
      // Ends when the bubbles close, not on a timer.
    } else {
      moveTimerRef.current = setTimeout(() => setMove(null), MOVE_BY_ID[id].duration)
    }
    setMove({ id, key: Date.now() })
  }, [kidId])

  const isBusy = () => {
    const s = live.current
    return !!s.move || s.showPicker || s.showWorkout || !['idle', 'sad'].includes(s.visualState)
  }

  // Alarm and chore reactions interrupt whatever move is playing.
  useEffect(() => {
    if (visualState === 'dodge' || REACTIONS.includes(visualState)) stopMove()
  }, [visualState, stopMove])

  useEffect(() => {
    if (alarmActive) setShowWorkout(false)
  }, [alarmActive])

  useEffect(() => () => {
    clearTimeout(moveTimerRef.current)
    clearTimeout(tapTimerRef.current)
  }, [])

  // Remember the last touch anywhere, so auto moves wait for a quiet screen.
  useEffect(() => {
    const onTouch = () => { lastTouchRef.current = Date.now() }
    window.addEventListener('pointerdown', onTouch, { passive: true })
    return () => window.removeEventListener('pointerdown', onTouch)
  }, [])

  // Night check once a minute.
  useEffect(() => {
    const id = setInterval(() => setNight(!isActiveHours()), 60000)
    return () => clearInterval(id)
  }, [])

  // Every 8–12 minutes, maybe do something on its own. The first one each day
  // is the Bible reading if it hasn't happened yet.
  useEffect(() => {
    let id
    const schedule = () => {
      id = setTimeout(tick, AUTO_MIN_MS + Math.random() * (AUTO_MAX_MS - AUTO_MIN_MS))
    }
    const tick = () => {
      const quiet = Date.now() - lastTouchRef.current > QUIET_BEFORE_AUTO_MS
      if (isActiveHours() && quiet && !isBusy()) {
        playMove(bibleReadToday(kidId)
          ? pickRandomMove(live.current.avatar.type, lastMoveIdRef.current)
          : 'bible')
      }
      schedule()
    }
    schedule()
    return () => clearTimeout(id)
  }, [kidId, playMove])

  // Morning: read the verse right after the first alarm of the day is turned off.
  useEffect(() => {
    if (alarmDismissedAt && !bibleReadToday(kidId)) playMove('bible')
  }, [alarmDismissedAt])

  // Single tap: random move. Double tap: character picker.
  function handleTap() {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current)
      tapTimerRef.current = null
      setShowPicker(true)
      return
    }
    tapTimerRef.current = setTimeout(() => {
      tapTimerRef.current = null
      if (isBusy()) return
      playMove(pickRandomMove(live.current.avatar.type, lastMoveIdRef.current))
    }, DOUBLE_TAP_MS)
  }

  function handleSave(newAvatar) {
    setAvatar(newAvatar)
    saveAvatar(kidId, newAvatar)
    setIsFirstChoice(false)
    setShowPicker(false)
  }

  const c = COLOR_MAP[avatar.color] || COLOR_MAP.purple
  const CharSvg = CHAR_MAP[avatar.type] || CHAR_MAP.mushroom
  const idleClass = `avatar-anim-${IDLE_ANIM[avatar.type] || 'bob'}`

  let animClass = idleClass
  let animStyle
  if (visualState === 'dodge') {
    animClass = idleClass
  } else if (REACTIONS.includes(visualState)) {
    animClass = `avatar-anim-${visualState}`
  } else if (move) {
    animClass = move.id === 'bible' ? `move-bible-${biblePhase}` : `move-${move.id}`
    animStyle = moveStyle(MOVE_BY_ID[move.id])
  } else if (night) {
    animClass = 'avatar-sleep'
  } else if (visualState === 'sad') {
    animClass = 'avatar-anim-sad'
  }

  const reading = move?.id === 'bible'

  return (
    <>
      <div
        className={`avatar-container${visualState === 'dodge' ? ' avatar-dodging' : ''}`}
        onClick={handleTap}
        title="Tap for a move, double-tap to change character"
      >
        <div key={move?.key || 'still'} className={animClass} style={animStyle}>
          <CharSvg c={c} />
        </div>
        {isFirstChoice && <span className="avatar-sparkle-hint">✨</span>}
      </div>

      {!alarmActive && !reading && (
        <button className="workout-btn" onClick={() => setShowWorkout(true)} aria-label="Workout break">
          💪
        </button>
      )}

      {reading && (
        <BibleBubble
          verse={verseForDate(new Date())}
          onPhase={setBiblePhase}
          onDone={stopMove}
        />
      )}

      {showWorkout && (
        <WorkoutBreak
          CharSvg={CharSvg}
          colors={c}
          onFinish={onWorkoutDone}
          onClose={() => setShowWorkout(false)}
        />
      )}

      {showPicker && (
        <AvatarPicker
          current={avatar}
          onSave={handleSave}
          onClose={() => setShowPicker(false)}
        />
      )}
    </>
  )
}
