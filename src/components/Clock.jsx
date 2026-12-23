import { useState, useEffect } from 'react'
import VerseOfTheDay from './VerseOfTheDay'
import { localDateKey } from '../utils/dates'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]


function getGreeting(hour) {
  if (hour < 5)  return '🌙 Good Night'
  if (hour < 12) return '☀️ Good Morning'
  if (hour < 17) return '🌤️ Good Afternoon'
  if (hour < 21) return '🌆 Good Evening'
  return '🌙 Good Night'
}

function formatTime(date) {
  let hours = date.getHours()
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  const ampm = hours >= 12 ? 'PM' : 'AM'
  hours = hours % 12 || 12
  return { display: `${hours}:${minutes}`, seconds, ampm }
}

export default function Clock({ childName, message }) {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const { display, seconds, ampm } = formatTime(now)
  const greeting = getGreeting(now.getHours())
  const dateStr = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`

  const parentMessage = message?.trim()

  return (
    <>
      {/* Left: greeting, parent's message (if any), verse of the day */}
      <div className="clock-left">
        <div className="clock-greeting">{greeting}, {childName}!</div>
        {parentMessage && <div className="clock-quote">{parentMessage}</div>}
        <VerseOfTheDay dateKey={localDateKey(now)} />
      </div>

      {/* Center: big time + date */}
      <div className="clock-center">
        <div className="clock-time">
          {display}
          <span style={{ fontSize: '2rem', color: 'rgba(255,255,255,0.5)', marginLeft: 4 }}>
            :{seconds}
          </span>
          <span style={{ fontSize: '1.5rem', color: 'rgba(255,255,255,0.4)', marginLeft: 8 }}>
            {ampm}
          </span>
        </div>
        <div className="clock-date">{dateStr}</div>
      </div>
    </>
  )
}
