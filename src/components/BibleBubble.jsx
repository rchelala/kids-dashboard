import { useState, useEffect } from 'react'

// Long verses stay up longer, within limits.
const readMs = text => Math.min(16000, 6000 + 60 * (text?.length || 0))

// Speech bubble with the verse, then a thought bubble with what it means.
// Tapping moves on early. Calls onPhase('read' | 'think') so the character can
// switch poses, and onDone when finished.
export default function BibleBubble({ verse, onPhase, onDone }) {
  const [phase, setPhase] = useState('read')

  useEffect(() => { onPhase?.(phase) }, [phase])

  useEffect(() => {
    const text = phase === 'read' ? verse.text : verse.explain
    const id = setTimeout(next, readMs(text))
    return () => clearTimeout(id)
  }, [phase])

  function next() {
    if (phase === 'read') setPhase('think')
    else onDone()
  }

  const text = phase === 'read' ? verse.text : verse.explain
  const long = text.length > 140

  return (
    <div
      className={`bible-bubble bible-bubble-${phase}${long ? ' bubble-long' : ''}`}
      onClick={e => { e.stopPropagation(); next() }}
      role="status"
    >
      {phase === 'read' ? (
        <>
          <div className="bible-bubble-label">📖 Today's verse</div>
          <div className="bible-bubble-text">“{verse.text}”</div>
          <div className="bible-bubble-ref">— {verse.ref}</div>
        </>
      ) : (
        <>
          <div className="bible-bubble-label">💡 What it means</div>
          <div className="bible-bubble-text">{verse.explain}</div>
        </>
      )}
      <div className="bible-bubble-hint">tap to {phase === 'read' ? 'keep going' : 'close'}</div>
    </div>
  )
}
