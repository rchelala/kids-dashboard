import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { verseForDate } from '../content/verses'

// Closes on its own so the kiosk can't be left sitting on the card all day.
const AUTO_CLOSE_MS = 90 * 1000

// One-line verse in the header; tap it to read it big with an explanation.
// `dateKey` changes at midnight, which picks the next verse.
export default function VerseOfTheDay({ dateKey }) {
  const [open, setOpen] = useState(false)
  const verse = verseForDate(new Date(`${dateKey}T12:00:00`))

  useEffect(() => {
    if (!open) return
    const id = setTimeout(() => setOpen(false), AUTO_CLOSE_MS)
    const onKey = e => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(id); window.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <>
      <button className="verse-line" onClick={() => setOpen(true)}>
        📖 <span className="verse-line-text">{verse.text}</span>
      </button>

      {open && createPortal(
        <div className="verse-overlay" role="dialog" aria-modal="true" aria-label="Verse of the day" onClick={() => setOpen(false)}>
          <div className="verse-modal" onClick={e => e.stopPropagation()}>
            <div className="verse-modal-label">📖 Verse of the Day</div>
            <div className="verse-modal-text">“{verse.text}”</div>
            <div className="verse-modal-ref">— {verse.ref}</div>
            <div className="verse-modal-explain">
              <div className="verse-modal-explain-title">💡 What it means</div>
              {verse.explain}
            </div>
            <button className="verse-modal-close" onClick={() => setOpen(false)}>Got it! 👍</button>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
