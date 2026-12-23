import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import { supabase } from './lib/supabase'
import { localDateKey, isWeekend } from './utils/dates'
import Clock from './components/Clock'
import ChoreList from './components/ChoreList'
import CalendarView from './components/CalendarView'
import AlarmDisplay from './components/AlarmDisplay'
import Celebration from './components/Celebration'
import AuthFlow from './components/AuthFlow'
import WeatherWidget from './components/WeatherWidget'
import AvatarCharacter from './components/AvatarCharacter'
import { isActiveHours } from './components/moves'

// Only parents open this, so the kiosk doesn't load it up front.
const AdminPanel = lazy(() => import('./components/AdminPanel'))

const DAY_MAP = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

// Active hours (isActiveHours, 5:30am - 6:30pm). Outside this window the kiosk stops polling
// to keep Vercel function invocations under the free-tier limit. The local
// alarm check loop keeps running, so the morning alarm still fires on time.

// Dismissed alarms are persisted so a kiosk reload inside the same minute
// doesn't immediately re-fire an alarm the kid already turned off. Keys embed
// the date, so anything not from today is dropped on load.
const DISMISSED_KEY = 'dismissedAlarms'

function loadDismissedAlarms() {
  try {
    const saved = JSON.parse(localStorage.getItem(DISMISSED_KEY))
    if (!Array.isArray(saved)) return new Set()
    const today = new Date().toDateString()
    return new Set(saved.filter(k => typeof k === 'string' && k.includes(today)))
  } catch { return new Set() }
}

function saveDismissedAlarms(keys) {
  try { localStorage.setItem(DISMISSED_KEY, JSON.stringify([...keys])) } catch {}
}

// Progress on each list. The daily list is due every day; the weekend list only
// exists on Sat/Sun.
function listProgress(chores) {
  const todayDone = chores?.todayCompletions || []
  const daily = chores?.weekday?.items || []
  const active = isWeekend() ? (chores?.weekend?.active || []) : []
  const weekendDone = chores?.weekend?.completions || {}
  return {
    daily: { total: daily.length, done: daily.filter(c => todayDone.includes(c.id)).length },
    weekend: { total: active.length, done: active.filter(id => weekendDone[id]).length }
  }
}

function deriveChoreState(chores) {
  if (!chores) return 'some'
  const { daily, weekend } = listProgress(chores)
  const total = daily.total + weekend.total
  const done = daily.done + weekend.done
  if (total === 0) return 'some'
  if (done === total) return 'all'
  if (done > 0) return 'some'
  return new Date().getHours() >= 10 ? 'none' : 'some'
}

// Flip one chore locally so the check mark appears before the server answers.
function flipChore(chores, kind, id) {
  if (!chores) return chores
  if (kind === 'weekday') {
    const today = localDateKey()
    const done = chores.todayCompletions || []
    const next = done.includes(id) ? done.filter(x => x !== id) : [...done, id]
    return {
      ...chores,
      todayCompletions: next,
      weekday: { ...chores.weekday, completions: { ...chores.weekday.completions, [today]: next } }
    }
  }
  const completions = chores.weekend?.completions || {}
  return { ...chores, weekend: { ...chores.weekend, completions: { ...completions, [id]: !completions[id] } } }
}

export default function App() {
  const [authCtx, setAuthCtx] = useState(null) // { session, kid, familyId }
  const authCtxRef = useRef(null)

  const [chores, setChores] = useState(null)
  const [alarms, setAlarms] = useState([])
  const [events, setEvents] = useState([])
  const [settings, setSettings] = useState(null)
  const [balance, setBalance] = useState(null)
  const [challenges, setChallenges] = useState([])
  const [rewards, setRewards] = useState([])
  const [stars, setStars] = useState(null)
  const [showAdmin, setShowAdmin] = useState(false)
  const [showCelebration, setShowCelebration] = useState(null)
  const [activeAlarm, setActiveAlarm] = useState(null)
  const [dismissedAlarms, setDismissedAlarms] = useState(loadDismissedAlarms)
  const [lastChoreCheckedAt, setLastChoreCheckedAt] = useState(null)
  const [justLoggedIn, setJustLoggedIn] = useState(false)
  const [alarmDismissedAt, setAlarmDismissedAt] = useState(null)
  const inFlight = useRef(new Set()) // taps waiting on the server, to ignore repeats

  function handleReady(ctx) {
    authCtxRef.current = ctx
    setAuthCtx(ctx)
  }

  useEffect(() => {
    if (!authCtx) return
    setJustLoggedIn(true)
    const id = setTimeout(() => setJustLoggedIn(false), 5000)
    return () => clearTimeout(id)
  }, [authCtx])

  // Authenticated fetch — JWT + kid/family headers on every request
  const authFetch = useCallback(async (url, options = {}) => {
    const { data: { session } } = await supabase.auth.getSession()
    const ctx = authCtxRef.current
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
    if (session) headers['Authorization'] = `Bearer ${session.access_token}`
    if (ctx?.kid && !headers['x-kid-id']) headers['x-kid-id'] = ctx.kid.id
    if (ctx?.familyId) headers['x-family-id'] = ctx.familyId
    return fetch(url, { ...options, headers })
  }, [])

  const fetchData = useCallback(async () => {
    if (!authCtxRef.current) return
    try {
      const res = await authFetch('/api/snapshot')
      if (!res.ok) throw new Error(`snapshot ${res.status}`)
      const data = await res.json()
      setChores(data.chores)
      setAlarms(data.alarms || [])
      setEvents(data.events || [])
      setSettings(data.settings)
      setBalance(data.balance)
      setChallenges(data.challenges || [])
      setRewards(data.rewards || [])
      setStars(data.stars)
    } catch (err) {
      console.error('Failed to fetch data:', err)
    }
  }, [authFetch])

  useEffect(() => {
    if (!authCtx) return
    // First load: always fetch so the kiosk has data, even if started during quiet hours.
    fetchData()
    // Then poll every 5 minutes, but skip the network call outside active hours.
    const id = setInterval(() => {
      if (isActiveHours()) fetchData()
    }, 300000)
    return () => clearInterval(id)
  }, [authCtx, fetchData])

  // Alarm check every second
  useEffect(() => {
    const check = () => {
      const now = new Date()
      if (now.getSeconds() !== 0) return
      const currentDay = DAY_MAP[now.getDay()]
      const hh = String(now.getHours()).padStart(2, '0')
      const mm = String(now.getMinutes()).padStart(2, '0')
      const timeStr = `${hh}:${mm}`
      for (const alarm of alarms) {
        if (!alarm.enabled) continue
        if (!alarm.days.includes(currentDay)) continue
        if (alarm.time !== timeStr) continue
        const key = `${alarm.id}-${now.toDateString()}-${timeStr}`
        if (dismissedAlarms.has(key)) continue
        setActiveAlarm({ ...alarm, dismissKey: key })
        break
      }
    }
    const id = setInterval(check, 1000)
    return () => clearInterval(id)
  }, [alarms, dismissedAlarms])

  function checkCelebration(updated, kind) {
    const { daily, weekend } = listProgress(updated)
    if (kind === 'weekday') {
      const today = localDateKey()
      if (daily.total > 0 && daily.done === daily.total && !updated.celebrationShown?.[today]) {
        setShowCelebration({ type: 'daily', date: today })
      }
    } else if (weekend.total > 0 && weekend.done === weekend.total && !updated.weekendCelebrationShown) {
      setShowCelebration({ type: 'weekend' })
    }
  }

  const handleChoreToggle = async (kind, choreId) => {
    const key = `${kind}:${choreId}`
    if (inFlight.current.has(key)) return
    inFlight.current.add(key)
    setChores(prev => flipChore(prev, kind, choreId))
    setLastChoreCheckedAt(Date.now())
    try {
      const res = await authFetch(`/api/chores/${kind}/${choreId}/toggle`, { method: 'POST' })
      if (!res.ok) throw new Error(`toggle ${res.status}`)
      const { stars: newStars, ...updated } = await res.json()
      setChores(updated)
      if (newStars) setStars(newStars)
      checkCelebration(updated, kind)
    } catch (err) {
      console.error(err)
      setChores(prev => flipChore(prev, kind, choreId)) // undo the optimistic flip
    } finally {
      inFlight.current.delete(key)
    }
  }

  // Returns null on success, or a message the confirm dialog shows to the kid.
  const handleRedeemReward = async (rewardId) => {
    try {
      const res = await authFetch(`/api/rewards/${rewardId}/redeem`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) return data?.error || 'Something went wrong'
      setStars(data)
      return null
    } catch (err) {
      console.error(err)
      return 'Something went wrong'
    }
  }

  const handleCelebrationDone = useCallback(async () => {
    const celebration = showCelebration
    setShowCelebration(null)
    if (!celebration) return
    setChores(prev => {
      if (!prev) return prev
      if (celebration.type === 'weekend') return { ...prev, weekendCelebrationShown: true }
      return { ...prev, celebrationShown: { ...prev.celebrationShown, [celebration.date]: true } }
    })
    await authFetch('/api/chores/celebration-shown', {
      method: 'POST',
      body: JSON.stringify({ type: celebration.type, date: celebration.date })
    }).catch(console.error)
  }, [showCelebration, authFetch])

  const handleChallengeToggle = async (challengeId) => {
    const key = `challenge:${challengeId}`
    if (inFlight.current.has(key)) return
    inFlight.current.add(key)
    const flip = list => list.map(c => c.id === challengeId ? { ...c, completed: !c.completed } : c)
    setChallenges(flip)
    try {
      const res = await authFetch(`/api/challenges/${challengeId}/complete`, { method: 'POST' })
      if (!res.ok) throw new Error(`challenge ${res.status}`)
      const data = await res.json()
      setChallenges(data.challenges || [])
      if (data.stars) setStars(data.stars)
    } catch (err) {
      console.error(err)
      setChallenges(flip)
    } finally {
      inFlight.current.delete(key)
    }
  }

  const handleDismissAlarm = () => {
    if (activeAlarm) {
      setDismissedAlarms(prev => {
        const next = new Set([...prev, activeAlarm.dismissKey])
        saveDismissedAlarms(next)
        return next
      })
      setAlarmDismissedAt(Date.now())
    }
    setActiveAlarm(null)
  }

  // The kid finished a workout break. Stars wait for a parent to approve them.
  // Resolves to { earned } for the workout screen, or null if it didn't save.
  const handleWorkoutDone = useCallback(async () => {
    try {
      const res = await authFetch('/api/workouts/complete', { method: 'POST' })
      if (!res.ok) throw new Error(`workout ${res.status}`)
      const data = await res.json()
      if (data.stars) setStars(data.stars)
      return { earned: !!data.earned }
    } catch (err) {
      console.error(err)
      return null
    }
  }, [authFetch])

  const handleAdminClose = () => {
    setShowAdmin(false)
    fetchData()
  }

  const handleSwitchKid = () => {
    // Reset auth context — AuthFlow reuses the existing session and shows the kid picker
    setAuthCtx(null)
    authCtxRef.current = null
  }

  if (!authCtx) {
    return <AuthFlow onReady={handleReady} />
  }

  if (!settings) {
    return (
      <div className="loading">
        <div className="loading-text">🚀 Loading {authCtx.kid.name}'s Dashboard...</div>
      </div>
    )
  }

  return (
    <div className="app">
      <div className="stars-bg" />
      <button className="admin-btn" onClick={() => setShowAdmin(true)} title="Parent Settings">⚙️</button>
      <button className="switch-kid-btn" onClick={handleSwitchKid} title="Switch kid">
        {authCtx.kid.emoji} {authCtx.kid.name}
      </button>

      <div className="kiosk-layout">
        <div className="header-card">
          <Clock childName={settings.childName || authCtx.kid.name} message={settings.dailyMessage} />
          <WeatherWidget />
        </div>
        <div className="middle-section">
          <div className="left-panel">
            <ChoreList
              chores={chores}
              stars={stars}
              balance={balance}
              onWeekdayToggle={id => handleChoreToggle('weekday', id)}
              onWeekendToggle={id => handleChoreToggle('weekend', id)}
            />
          </div>
          <div className="right-panel">
            <CalendarView
              events={events}
              challenges={challenges}
              onChallengeToggle={handleChallengeToggle}
              rewards={rewards}
              balance={balance}
              stars={stars}
              onRedeemReward={handleRedeemReward}
            />
          </div>
        </div>
        <div className="bottom-section">
          <AlarmDisplay alarms={alarms} activeAlarm={activeAlarm} onDismiss={handleDismissAlarm} />
        </div>
      </div>

      {showCelebration && chores && (
        <Celebration
          childName={settings.childName || authCtx.kid.name}
          earnings={chores.earnings?.earnings}
          allowance={settings.allowanceAmount}
          type={showCelebration.type}
          stars={stars}
          onDone={handleCelebrationDone}
        />
      )}

      {showAdmin && (
        <Suspense fallback={null}>
          <AdminPanel
            chores={chores}
            alarms={alarms}
            events={events}
            settings={settings}
            balance={balance}
            challenges={challenges}
            rewards={rewards}
            stars={stars}
            kid={authCtx.kid}
            authFetch={authFetch}
            onClose={handleAdminClose}
            onSwitchKid={handleSwitchKid}
          />
        </Suspense>
      )}

      <AvatarCharacter
        kidId={authCtx.kid.id}
        alarmActive={!!activeAlarm}
        choreState={deriveChoreState(chores)}
        lastChoreAt={lastChoreCheckedAt}
        justLoggedIn={justLoggedIn}
        alarmDismissedAt={alarmDismissedAt}
        onWorkoutDone={handleWorkoutDone}
      />
    </div>
  )
}
