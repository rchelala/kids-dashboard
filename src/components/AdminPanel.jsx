import { useState, useEffect } from 'react'
import { SOUND_OPTIONS, playSound } from '../utils/sounds'

const CHORE_EMOJIS = ['🛏️', '💩', '🐾', '🧹', '🍽️', '🐕', '🐈', '🌿', '🚿', '👕', '📚', '🗑️', '🧺', '✅', '🚗', '🪴', '🪣', '🧽']
const EVENT_EMOJIS = ['🎂', '⚽', '🎮', '🏥', '🏫', '🎉', '🎵', '✈️', '🏖️', '🎁', '📅', '🦷', '💉', '🎭']
const CHALLENGE_EMOJIS = ['💪', '🏃', '🤸', '🧘', '🚴', '🏋️', '⭐', '🔥', '🎯', '🏆', '🦁', '🚀', '🌟', '💥', '🎉']
const REWARD_EMOJIS = ['🎁', '🎮', '🍦', '🎬', '🧸', '🍕', '🚲', '📱', '🎨', '🎸', '⚽', '🛼', '🍿', '🎟️', '💎']
const KID_EMOJIS = ['⭐', '🚀', '🦁', '🐉', '🦊', '🐬', '🦋', '🎮', '⚽', '🎵', '🌟', '🎯']
const EVENT_COLORS = ['#4ECDC4', '#FF6B6B', '#A78BFA', '#60A5FA', '#34D399', '#FBBF24', '#F472B6']
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const DAY_LABELS = { sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' }

const TABS = [
  ['chores', '📋 Chores'],
  ['weekend', '🌟 Weekend'],
  ['stars', '⭐ Stars'],
  ['money', '🐷 Money'],
  ['alarms', '⏰ Alarms'],
  ['calendar', '📅 Calendar'],
  ['settings', '🔧 Settings'],
]

function formatAlarmTime(timeStr) {
  const [h, m] = timeStr.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const money = n => `$${Number(n || 0).toFixed(2)}`

function EmojiPicker({ options, value, onChange }) {
  return (
    <div className="emoji-picker">
      {options.map(em => (
        <span key={em} className={`emoji-option ${value === em ? 'selected' : ''}`} onClick={() => onChange(em)}>{em}</span>
      ))}
    </div>
  )
}

const Hint = ({ children }) => <div className="admin-hint">{children}</div>
const Empty = ({ children }) => <div className="admin-empty">{children}</div>

// Name + emoji form used for chores, rewards and challenges. `extra` renders
// additional inputs (like a star count) between the name and the buttons.
function AddForm({ placeholder, emojis, defaultEmoji, onAdd, extra, buttons }) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(defaultEmoji)
  const submit = async (handler = onAdd) => {
    if (!name.trim()) return
    const ok = await handler(name.trim(), emoji)
    if (ok !== false) { setName(''); setEmoji(defaultEmoji) }
  }
  return (
    <>
      <div className="admin-form-row">
        <div className="admin-input-group">
          <input
            className="admin-input"
            placeholder={placeholder}
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submit()}
          />
        </div>
        {extra}
        {buttons
          ? buttons.map(([label, handler, cls]) => (
            <button key={label} className={cls || 'admin-btn-add'} onClick={() => submit(handler)}>{label}</button>
          ))
          : <button className="admin-btn-add" onClick={() => submit()}>Add</button>}
      </div>
      <EmojiPicker options={emojis} value={emoji} onChange={setEmoji} />
    </>
  )
}

// Amount field with add/subtract buttons, so nobody has to type a minus sign
// on the touchscreen. Used for both stars and dollars.
function AdjustForm({ label, inputMode, step, placeholder, notePlaceholder, addLabel, subtractLabel, onAdjust }) {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const go = async sign => {
    const n = Math.abs(Number(amount))
    if (!n) return
    if (await onAdjust(sign * n, note.trim()) !== false) { setAmount(''); setNote('') }
  }
  return (
    <div className="admin-form-row">
      <div className="admin-input-group" style={{ maxWidth: 110 }}>
        <label className="admin-label">{label}</label>
        <input type="number" inputMode={inputMode} min="0" step={step} className="admin-input"
          placeholder={placeholder} value={amount} onChange={e => setAmount(e.target.value)} />
      </div>
      <div className="admin-input-group">
        <label className="admin-label">Note</label>
        <input className="admin-input" placeholder={notePlaceholder} value={note} onChange={e => setNote(e.target.value)} />
      </div>
      <button className="admin-btn-add" onClick={() => go(1)}>{addLabel}</button>
      <button className="admin-btn-danger" onClick={() => go(-1)}>{subtractLabel}</button>
    </div>
  )
}

function SettingsForm({ settings, call, onSaved }) {
  const [form, setForm] = useState({
    childName: settings?.childName || '',
    allowanceAmount: settings?.allowanceAmount ?? 3,
    deductionPerMissedChore: settings?.deductionPerMissedChore ?? 0.25,
    starsPerDay: settings?.starsPerDay ?? 5,
    dailyMessage: settings?.dailyMessage || '',
  })
  const [pin, setPin] = useState('')
  const [saved, setSaved] = useState(false)
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }))

  async function save(overrides = {}) {
    const body = { ...form, ...overrides, dailyMessage: (overrides.dailyMessage ?? form.dailyMessage).trim() }
    if (pin.trim()) body.adminPin = pin.trim()
    const data = await call('/api/admin/settings', 'PUT', body)
    if (!data) return
    onSaved(data)
    setForm(f => ({ ...f, dailyMessage: data.dailyMessage }))
    setPin('')
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <>
      <div className="admin-input-group">
        <label className="admin-label">Name</label>
        <input className="admin-input" name="kid-name" autoComplete="off" value={form.childName} onChange={set('childName')} />
      </div>
      <div className="admin-form-row">
        <div className="admin-input-group">
          <label className="admin-label">Weekly allowance ($)</label>
          <input type="number" inputMode="decimal" className="admin-input" min="0" step="0.50" value={form.allowanceAmount} onChange={set('allowanceAmount')} />
        </div>
        <div className="admin-input-group">
          <label className="admin-label">Minus per missed chore ($)</label>
          <input type="number" inputMode="decimal" className="admin-input" min="0" step="0.05" value={form.deductionPerMissedChore} onChange={set('deductionPerMissedChore')} />
        </div>
        <div className="admin-input-group">
          <label className="admin-label">⭐ per full day</label>
          <input type="number" inputMode="numeric" className="admin-input" min="0" step="1" value={form.starsPerDay} onChange={set('starsPerDay')} />
        </div>
      </div>

      <div className="admin-section-title admin-gap">Message on the dashboard</div>
      <Hint>Shared by every kid. Shows above the verse of the day. Leave it empty to show just the verse.</Hint>
      <div className="admin-form-row">
        <div className="admin-input-group">
          <input className="admin-input" name="daily-message" autoComplete="off" placeholder="e.g. Have an amazing day! 🚀" value={form.dailyMessage} onChange={set('dailyMessage')} />
        </div>
        {settings?.dailyMessage && (
          <button className="admin-btn-secondary" onClick={() => save({ dailyMessage: '' })}>Clear</button>
        )}
      </div>

      <div className="admin-section-title admin-gap">Settings PIN</div>
      <div className="admin-input-group">
        {/* new-password stops the browser treating this as a login form and filling
            in the saved account email/password (it did, into the message box). */}
        <input type="password" className="admin-input" name="new-settings-pin" autoComplete="new-password" placeholder="Type a new PIN to change it" value={pin} onChange={e => setPin(e.target.value)} />
      </div>

      <button className="admin-btn-add admin-gap" onClick={() => save()}>{saved ? '✅ Saved!' : 'Save'}</button>
    </>
  )
}

export default function AdminPanel({ chores, alarms, events, settings, balance, challenges, rewards, stars, kid, authFetch, onClose, onSwitchKid }) {
  const [authed, setAuthed] = useState(false)
  const [password, setPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [tab, setTab] = useState('chores')

  const [allKids, setAllKids] = useState([kid])
  const [managingKidId, setManagingKidId] = useState(kid.id)

  // Everything about the kid being managed. Starts from the dashboard's data
  // and is replaced wholesale when switching to another kid.
  const [d, setD] = useState({ kidId: kid.id, chores, alarms, events, settings, balance, challenges, rewards, stars })
  const patch = updates => setD(prev => ({ ...prev, ...updates }))
  const name = d.settings?.childName || 'your kid'

  // One request helper: sends the managed kid, parses JSON, reports errors.
  // Returns the response body, or null on failure.
  async function call(url, method = 'POST', body) {
    try {
      const res = await authFetch(url, {
        method,
        headers: { 'x-kid-id': managingKidId },
        body: body === undefined ? undefined : JSON.stringify(body)
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) { alert(data?.error || `Something went wrong (${res.status})`); return null }
      return data
    } catch (err) {
      console.error(err)
      alert('Could not reach the server. Try again.')
      return null
    }
  }

  useEffect(() => {
    if (!authed) return
    authFetch('/api/families/kids').then(r => r.json()).then(setAllKids).catch(console.error)
  }, [authed])

  useEffect(() => {
    if (!authed || managingKidId === d.kidId) return
    call('/api/snapshot', 'GET').then(data => {
      if (data) setD({ ...data, kidId: managingKidId })
    })
  }, [managingKidId, authed])

  async function handleLogin(e) {
    e.preventDefault()
    const res = await authFetch('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) })
    if (res.ok) { setAuthed(true); setPwError('') }
    else { setPwError('Wrong PIN. Try again.'); setPassword('') }
  }

  // ── Chores ──────────────────────────────────────────────────────────────────

  async function choreCall(url, method, body) {
    const data = await call(url, method, body)
    if (data) patch({ chores: { ...d.chores, ...data } })
    return !!data
  }

  const pool = d.chores?.weekend?.pool || []
  const activeWeekend = d.chores?.weekend?.active || []

  // Weekend picks save on tap. The list updates first so it feels instant.
  function toggleWeekendChore(id) {
    const next = activeWeekend.includes(id) ? activeWeekend.filter(x => x !== id) : [...activeWeekend, id]
    patch({ chores: { ...d.chores, weekend: { ...d.chores.weekend, active: next } } })
    choreCall('/api/admin/chores/weekend/activate', 'POST', { active: next })
  }

  // ── Stars ───────────────────────────────────────────────────────────────────

  async function adjustStars(amount, note) {
    const data = await call('/api/admin/stars/adjust', 'POST', { amount: Math.round(amount), note })
    if (data) patch({ stars: data })
    return !!data
  }

  async function decideWorkout(id, decision) {
    const data = await call(`/api/admin/workouts/${id}/${decision}`, 'POST')
    if (data) patch({ stars: data })
  }

  async function updateRewardStars(id, starCost) {
    const data = await call(`/api/admin/rewards/${id}`, 'PUT', { starCost })
    if (data) patch({ rewards: data })
  }

  // ── Money ───────────────────────────────────────────────────────────────────

  async function adjustMoney(amount, note) {
    const data = await call('/api/admin/balance/adjust', 'POST', { amount, note })
    if (data) patch({ balance: data })
    return !!data
  }

  // ── Alarms ──────────────────────────────────────────────────────────────────

  const [newAlarm, setNewAlarm] = useState({ time: '06:00', label: 'Wake up!', days: ['mon', 'tue', 'wed', 'thu', 'fri'], sound: 'rocket' })

  async function addAlarm() {
    if (!newAlarm.time || newAlarm.days.length === 0) return
    const data = await call('/api/admin/alarms', 'POST', newAlarm)
    if (data) { patch({ alarms: data }); setNewAlarm(a => ({ ...a, label: 'Wake up!', time: '06:00' })) }
  }

  async function alarmCall(id, method, body) {
    const data = await call(`/api/admin/alarms/${id}`, method, body)
    if (data) patch({ alarms: data })
  }

  // ── Calendar ────────────────────────────────────────────────────────────────

  const [newEvent, setNewEvent] = useState({ title: '', date: '', emoji: '📅', color: '#4ECDC4' })
  const [icalInput, setIcalInput] = useState(settings?.icalUrl || '')
  const [icalSaved, setIcalSaved] = useState(false)
  useEffect(() => { setIcalInput(d.settings?.icalUrl || '') }, [d.settings?.icalUrl])

  async function addEvent() {
    if (!newEvent.title.trim() || !newEvent.date) return
    const data = await call('/api/admin/calendar', 'POST', { ...newEvent, title: newEvent.title.trim() })
    if (data) { patch({ events: data }); setNewEvent(ev => ({ ...ev, title: '', date: '' })) }
  }

  async function deleteEvent(id) {
    const data = await call(`/api/admin/calendar/${id}`, 'DELETE')
    if (data) patch({ events: data })
  }

  async function saveIcalUrl() {
    const data = await call('/api/admin/settings', 'PUT', { icalUrl: icalInput.trim() || null })
    if (!data) return
    patch({ settings: { ...d.settings, ...data } })
    setIcalSaved(true)
    setTimeout(() => setIcalSaved(false), 2000)
  }

  // ── Kids ────────────────────────────────────────────────────────────────────

  async function addKid(kidName, kidEmoji) {
    const data = await call('/api/families/kids', 'POST', { kidName, kidEmoji })
    if (data) setAllKids(data)
    return !!data
  }

  async function removeKid(target) {
    if (!window.confirm(`Remove ${target.name}? This permanently deletes all their chores, stars, money and alarms.`)) return
    const data = await call(`/api/families/kids/${target.id}`, 'DELETE')
    if (!data) return
    setAllKids(data)
    if (target.id === kid.id) onSwitchKid?.()
    else if (target.id === managingKidId) setManagingKidId(kid.id)
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  const starBalance = Math.max(0, Number(d.stars?.balance || 0))
  const pendingWorkouts = (d.stars?.transactions || []).filter(t => t.type === 'workout' && t.status === 'pending')
  const manualEvents = (d.events || []).filter(e => !e.source).sort((a, b) => a.date.localeCompare(b.date))

  return (
    <div className="admin-overlay">
      <div className="admin-modal">
        <div className="admin-header">
          <span className="admin-title">⚙️ Parent Settings</span>
          {authed && allKids.length > 1 && (
            <select className="admin-kid-select" value={managingKidId} onChange={e => setManagingKidId(e.target.value)}>
              {allKids.map(k => <option key={k.id} value={k.id}>{k.emoji} {k.name}</option>)}
            </select>
          )}
          <button className="admin-close-btn" onClick={onClose}>✕</button>
        </div>

        {!authed ? (
          <form className="password-form" onSubmit={handleLogin}>
            <h2>🔒 Parent Access</h2>
            <p>Enter your PIN to continue</p>
            <input className="pw-input" type="password" placeholder="PIN" value={password} onChange={e => setPassword(e.target.value)} autoFocus />
            {pwError && <div className="pw-error">{pwError}</div>}
            <button type="submit" className="pw-submit-btn">Unlock</button>
          </form>
        ) : (
          <>
            <div className="admin-tabs">
              {TABS.map(([t, label]) => (
                <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{label}</button>
              ))}
            </div>

            <div className="admin-body">
              {d.kidId !== managingKidId && <Empty>Loading…</Empty>}

              {/* ── CHORES ─────────────────────────────────────────────── */}
              {d.kidId === managingKidId && tab === 'chores' && (
                <>
                  <div className="admin-section-title">Every-day chores</div>
                  <Hint>Due every day, weekends too. Finishing all of them earns {d.stars?.starsPerDay ?? 5} ⭐.</Hint>
                  <AddForm
                    placeholder="e.g. Make bed"
                    emojis={CHORE_EMOJIS}
                    defaultEmoji="✅"
                    onAdd={(n, emoji) => choreCall('/api/admin/chores/weekday', 'POST', { name: n, emoji })}
                  />
                  <div className="admin-list admin-gap">
                    {(d.chores?.weekday?.items || []).map(chore => (
                      <div key={chore.id} className="admin-list-item">
                        <span className="admin-item-emoji">{chore.emoji}</span>
                        <div className="admin-list-item-info">{chore.name}</div>
                        <button className="admin-btn-danger" onClick={() => choreCall(`/api/admin/chores/weekday/${chore.id}`, 'DELETE')}>Remove</button>
                      </div>
                    ))}
                    {!d.chores?.weekday?.items?.length && <Empty>No chores yet</Empty>}
                  </div>
                  <div className="admin-divider">
                    <button
                      className="admin-btn-secondary"
                      onClick={() => window.confirm("Clear all of this week's check marks?") && choreCall('/api/admin/chores/reset', 'POST')}
                    >
                      🔄 Clear this week's check marks
                    </button>
                  </div>
                </>
              )}

              {/* ── WEEKEND ────────────────────────────────────────────── */}
              {d.kidId === managingKidId && tab === 'weekend' && (
                <>
                  <div className="admin-section-title">This weekend</div>
                  <Hint>Tap a chore to turn it on or off for {name} this weekend. Saves straight away.</Hint>
                  <div className="admin-list">
                    {pool.map(chore => (
                      <div key={chore.id} className="admin-list-item admin-tappable" onClick={() => toggleWeekendChore(chore.id)}>
                        <span className="admin-item-emoji">{activeWeekend.includes(chore.id) ? '✅' : '⬜'}</span>
                        <span className="admin-item-emoji">{chore.emoji}</span>
                        <span className="admin-list-item-info">{chore.name}</span>
                        <button
                          className="admin-btn-danger"
                          onClick={e => { e.stopPropagation(); choreCall(`/api/admin/chores/weekend/pool/${chore.id}`, 'DELETE') }}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    {pool.length === 0 && <Empty>No weekend chores yet. Add some below.</Empty>}
                  </div>

                  <div className="admin-section-title admin-gap">Add a weekend chore</div>
                  <AddForm
                    placeholder="e.g. Wash the car"
                    emojis={CHORE_EMOJIS}
                    defaultEmoji="✅"
                    buttons={[
                      ['Add for this weekend', (n, emoji) => choreCall('/api/admin/chores/weekend/custom', 'POST', { name: n, emoji })],
                      ['Save for later', (n, emoji) => choreCall('/api/admin/chores/weekend/pool', 'POST', { name: n, emoji }), 'admin-btn-secondary'],
                    ]}
                  />
                </>
              )}

              {/* ── STARS ──────────────────────────────────────────────── */}
              {d.kidId === managingKidId && tab === 'stars' && (
                <>
                  <div className="admin-big-number admin-gold">⭐ {starBalance}</div>
                  <Hint>{name} earns {d.stars?.starsPerDay ?? 5} ⭐ for each day every chore is done, plus whatever challenges pay. Stars buy rewards.</Hint>

                  {pendingWorkouts.length > 0 && (
                    <>
                      <div className="admin-section-title admin-gap">Waiting for approval</div>
                      <Hint>{name} finished a workout break. Approve to add the stars.</Hint>
                      <div className="admin-list">
                        {pendingWorkouts.map(t => (
                          <div key={t.id} className="admin-list-item">
                            <span className="admin-item-emoji">{t.emoji}</span>
                            <div className="admin-list-item-info">{t.title}
                              <div className="admin-list-item-sub">{t.date} · +{t.amount} ⭐</div>
                            </div>
                            <button className="admin-btn-add" onClick={() => decideWorkout(t.id, 'approve')}>Approve</button>
                            <button className="admin-btn-secondary" onClick={() => decideWorkout(t.id, 'decline')}>Not this time</button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  <div className="admin-section-title admin-gap">Give or take stars</div>
                  <AdjustForm
                    label="Stars" inputMode="numeric" step="1" placeholder="5" notePlaceholder="e.g. Helped with dishes"
                    addLabel="+ Add" subtractLabel="− Remove" onAdjust={adjustStars}
                  />

                  <div className="admin-section-title admin-gap">Rewards</div>
                  <RewardAdder call={call} onSaved={rewards => patch({ rewards })} />
                  <div className="admin-list admin-gap">
                    {(d.rewards || []).map(r => (
                      <div key={r.id} className="admin-list-item">
                        <span className="admin-item-emoji">{r.emoji}</span>
                        <div className="admin-list-item-info">{r.title}
                          {Number(r.star_cost || 0) === 0 && <div className="admin-list-item-sub admin-warn">Set a star cost so {name} can pick it</div>}
                        </div>
                        <div className="admin-input-group" style={{ maxWidth: 76 }}>
                          <label className="admin-label">⭐</label>
                          <input
                            className="admin-input" type="number" inputMode="numeric" step="1" min="0"
                            defaultValue={Number(r.star_cost || 0)}
                            onBlur={e => {
                              const next = Math.max(0, Math.round(Number(e.target.value) || 0))
                              if (next !== Number(r.star_cost || 0)) updateRewardStars(r.id, next)
                            }}
                            onKeyDown={e => e.key === 'Enter' && e.target.blur()}
                          />
                        </div>
                        <button className="admin-btn-danger" onClick={async () => {
                          const data = await call(`/api/admin/rewards/${r.id}`, 'DELETE')
                          if (data) patch({ rewards: data })
                        }}>Remove</button>
                      </div>
                    ))}
                    {!d.rewards?.length && <Empty>No rewards yet</Empty>}
                  </div>

                  <div className="admin-section-title admin-gap">Challenges</div>
                  <Hint>Bonus tasks. Checking one off pays its stars; unchecking takes them back.</Hint>
                  <ChallengeAdder call={call} onSaved={challenges => patch({ challenges })} />
                  <div className="admin-list admin-gap">
                    {(d.challenges || []).map(c => (
                      <div key={c.id} className="admin-list-item">
                        <span className="admin-item-emoji">{c.emoji}</span>
                        <div className="admin-list-item-info">{c.title}
                          <div className="admin-list-item-sub">
                            {c.reward > 0 ? `+${Math.round(c.reward)} ⭐` : 'No stars'}{c.completed ? ' · ✓ done' : ''}
                          </div>
                        </div>
                        <button className="admin-btn-danger" onClick={async () => {
                          const data = await call(`/api/admin/challenges/${c.id}`, 'DELETE')
                          if (data) patch({ challenges: data })
                        }}>Remove</button>
                      </div>
                    ))}
                    {!d.challenges?.length && <Empty>No challenges yet</Empty>}
                  </div>
                  {d.challenges?.some(c => c.completed) && (
                    <button className="admin-btn-secondary admin-gap" onClick={async () => {
                      const data = await call('/api/admin/challenges/reset', 'POST')
                      if (data) patch({ challenges: data })
                    }}>
                      Uncheck all so they can be done again
                    </button>
                  )}

                  {d.stars?.transactions?.length > 0 && (
                    <>
                      <div className="admin-section-title admin-gap">Star history</div>
                      <div className="admin-list">
                        {[...d.stars.transactions].reverse().map(t => {
                          const amount = t.amount !== undefined ? t.amount : -t.cost
                          const pending = t.status === 'pending'
                          const sub = t.type === 'adjust' ? 'parent' : t.type === 'challenge' ? 'challenge'
                            : t.type === 'workout' ? (pending ? 'workout · waiting for approval' : 'workout') : 'reward'
                          return (
                            <div key={t.id} className="admin-list-item">
                              <span className="admin-item-emoji">{t.emoji}</span>
                              <div className="admin-list-item-info">{t.title}
                                <div className="admin-list-item-sub">{t.date} · {sub}</div>
                              </div>
                              <span className={pending ? 'admin-muted' : amount > 0 ? 'admin-plus' : 'admin-minus'}>
                                {amount > 0 ? '+' : '−'}{Math.abs(amount)} ⭐
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </>
              )}

              {/* ── MONEY ──────────────────────────────────────────────── */}
              {d.kidId === managingKidId && tab === 'money' && (
                <>
                  <div className={`admin-big-number ${(d.balance?.balance ?? 0) >= 0 ? 'admin-plus' : 'admin-minus'}`}>
                    🐷 {money(d.balance?.balance)}
                  </div>
                  <Hint>
                    This week {name} is on track for {money(d.chores?.earnings?.earnings)} of {money(d.settings?.allowanceAmount)}.
                    The allowance goes into the jar automatically every Monday.
                  </Hint>

                  <div className="admin-section-title admin-gap">Add or spend</div>
                  <AdjustForm
                    label="Amount ($)" inputMode="decimal" step="0.01" placeholder="0.00" notePlaceholder="e.g. Birthday money, toy"
                    addLabel="+ Add" subtractLabel="− Spend" onAdjust={adjustMoney}
                  />

                  <div className="admin-section-title admin-gap">Jar history</div>
                  <div className="admin-list">
                    {[...(d.balance?.transactions || [])].reverse().map(tx => {
                      const isSpend = tx.type === 'spend'
                      const icon = tx.type === 'earn' ? '📅' : isSpend ? '🛍️' : '➕'
                      return (
                        <div key={tx.id} className="admin-list-item">
                          <span className="admin-item-emoji">{icon}</span>
                          <div className="admin-list-item-info">{tx.note}
                            <div className="admin-list-item-sub">{tx.date}</div>
                          </div>
                          <span className={isSpend ? 'admin-minus' : 'admin-plus'}>
                            {isSpend ? '−' : '+'}{money(Math.abs(tx.amount))}
                          </span>
                        </div>
                      )
                    })}
                    {!d.balance?.transactions?.length && <Empty>Nothing yet</Empty>}
                  </div>

                  <div className="admin-section-title admin-gap">Past weeks</div>
                  {!d.chores?.history?.length ? (
                    <Empty>Nothing yet. Check back after the first week!</Empty>
                  ) : (
                    <div className="history-grid">
                      {[...d.chores.history].reverse().map(h => (
                        <div key={h.week} className="history-item">
                          <div className="history-week">Week of {formatDate(h.week)}</div>
                          <div className="history-status">
                            {h.totalPossible > 0 && h.totalActual >= h.totalPossible ? '🏆' : h.totalActual > 0 ? '⭐' : '📋'}
                          </div>
                          <div className="history-earned">{money(h.earnings)}{h.stars != null ? ` · ${h.stars} ⭐` : ''}</div>
                          <div className="history-count">{h.totalActual}/{h.totalPossible} chores done</div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* ── ALARMS ─────────────────────────────────────────────── */}
              {d.kidId === managingKidId && tab === 'alarms' && (
                <>
                  <div className="admin-section-title">New alarm</div>
                  <div className="admin-form-row">
                    <div className="admin-input-group" style={{ maxWidth: 140 }}>
                      <label className="admin-label">Time</label>
                      <input type="time" className="admin-input" value={newAlarm.time} onChange={e => setNewAlarm(a => ({ ...a, time: e.target.value }))} />
                    </div>
                    <div className="admin-input-group">
                      <label className="admin-label">Label</label>
                      <input className="admin-input" placeholder="Wake up!" value={newAlarm.label} onChange={e => setNewAlarm(a => ({ ...a, label: e.target.value }))} />
                    </div>
                    <button className="admin-btn-add" onClick={addAlarm}>Add</button>
                  </div>
                  <label className="admin-label">Days</label>
                  <div className="days-grid">
                    {DAYS.map(day => (
                      <span
                        key={day}
                        className={`day-chip ${newAlarm.days.includes(day) ? 'selected' : ''}`}
                        onClick={() => setNewAlarm(a => ({ ...a, days: a.days.includes(day) ? a.days.filter(x => x !== day) : [...a.days, day] }))}
                      >
                        {DAY_LABELS[day]}
                      </span>
                    ))}
                  </div>
                  <label className="admin-label admin-gap">Sound (tap to hear it)</label>
                  <div className="days-grid">
                    {SOUND_OPTIONS.map(s => (
                      <span
                        key={s.id}
                        className={`day-chip ${newAlarm.sound === s.id ? 'selected' : ''}`}
                        onClick={() => { setNewAlarm(a => ({ ...a, sound: s.id })); playSound(s.id) }}
                      >
                        {s.label}
                      </span>
                    ))}
                  </div>

                  <div className="admin-section-title admin-gap">{name}'s alarms</div>
                  <div className="admin-list">
                    {(d.alarms || []).map(alarm => (
                      <div key={alarm.id} className="admin-list-item">
                        <div className="admin-list-item-info">
                          <div>{formatAlarmTime(alarm.time)} — {alarm.label}</div>
                          <div className="admin-list-item-sub">
                            {alarm.days.map(day => DAY_LABELS[day]).join(', ')} · {SOUND_OPTIONS.find(s => s.id === alarm.sound)?.label || '🎵 Default'}
                          </div>
                        </div>
                        <label className="toggle">
                          <input type="checkbox" checked={alarm.enabled} onChange={() => alarmCall(alarm.id, 'PUT', { enabled: !alarm.enabled })} />
                          <span className="toggle-slider" />
                        </label>
                        <button className="admin-btn-danger" onClick={() => alarmCall(alarm.id, 'DELETE')}>Delete</button>
                      </div>
                    ))}
                    {!d.alarms?.length && <Empty>No alarms yet</Empty>}
                  </div>
                </>
              )}

              {/* ── CALENDAR ───────────────────────────────────────────── */}
              {d.kidId === managingKidId && tab === 'calendar' && (
                <>
                  <div className="admin-section-title">Google / Apple calendar for {name}</div>
                  <div className="admin-form-row">
                    <div className="admin-input-group">
                      <input
                        className="admin-input"
                        placeholder="https://calendar.google.com/calendar/ical/..."
                        value={icalInput}
                        onChange={e => setIcalInput(e.target.value)}
                      />
                    </div>
                    <button className="admin-btn-add" onClick={saveIcalUrl}>{icalSaved ? '✅ Saved!' : 'Save'}</button>
                  </div>
                  <Hint>
                    Google: Calendar Settings → your calendar → "Secret address in iCal format".<br />
                    Apple: iCloud.com → Calendar → Share → Copy Link.
                  </Hint>

                  <div className="admin-section-title admin-gap">Add an event (everyone sees it)</div>
                  <div className="admin-form-row">
                    <div className="admin-input-group">
                      <input className="admin-input" placeholder="e.g. Soccer game" value={newEvent.title} onChange={e => setNewEvent(ev => ({ ...ev, title: e.target.value }))} />
                    </div>
                    <div className="admin-input-group" style={{ maxWidth: 160 }}>
                      <input type="date" className="admin-input" value={newEvent.date} onChange={e => setNewEvent(ev => ({ ...ev, date: e.target.value }))} />
                    </div>
                    <button className="admin-btn-add" onClick={addEvent}>Add</button>
                  </div>
                  <EmojiPicker options={EVENT_EMOJIS} value={newEvent.emoji} onChange={emoji => setNewEvent(ev => ({ ...ev, emoji }))} />
                  <div className="color-picker">
                    {EVENT_COLORS.map(c => (
                      <span
                        key={c}
                        className={`color-option ${newEvent.color === c ? 'selected' : ''}`}
                        style={{ background: c }}
                        onClick={() => setNewEvent(ev => ({ ...ev, color: c }))}
                      />
                    ))}
                  </div>

                  <div className="admin-section-title admin-gap">Added events</div>
                  <div className="admin-list">
                    {manualEvents.map(ev => (
                      <div key={ev.id} className="admin-list-item">
                        <span className="admin-item-emoji">{ev.emoji}</span>
                        <div className="admin-list-item-info">{ev.title}
                          <div className="admin-list-item-sub">{formatDate(ev.date)}</div>
                        </div>
                        <button className="admin-btn-danger" onClick={() => deleteEvent(ev.id)}>Delete</button>
                      </div>
                    ))}
                    {manualEvents.length === 0 && <Empty>No events added</Empty>}
                  </div>
                </>
              )}

              {/* ── SETTINGS ───────────────────────────────────────────── */}
              {d.kidId === managingKidId && tab === 'settings' && (
                <>
                  <div className="admin-section-title">{name}</div>
                  <SettingsForm
                    key={d.kidId}
                    settings={d.settings}
                    call={call}
                    onSaved={s => {
                      patch({ settings: { ...d.settings, ...s } })
                      setAllKids(list => list.map(k => k.id === managingKidId ? { ...k, name: s.childName } : k))
                    }}
                  />

                  <div className="admin-section-title admin-gap admin-divider">Kids</div>
                  <div className="admin-list">
                    {allKids.map(k => (
                      <div key={k.id} className="admin-list-item">
                        <span className="admin-item-emoji">{k.emoji}</span>
                        <div className="admin-list-item-info">{k.name}
                          {k.id === kid.id && <div className="admin-list-item-sub">on the dashboard now</div>}
                        </div>
                        <button className="admin-btn-danger" onClick={() => removeKid(k)}>Remove</button>
                      </div>
                    ))}
                  </div>
                  <div className="admin-section-title admin-gap">Add a kid</div>
                  <AddForm placeholder="Kid's name" emojis={KID_EMOJIS} defaultEmoji="⭐" onAdd={addKid} />
                  <Hint>Switch the dashboard between kids with the name button in its top-left corner.</Hint>
                </>
              )}

            </div>
          </>
        )}
      </div>
    </div>
  )
}

function StarCountInput({ value, onChange, label = 'Stars ⭐' }) {
  return (
    <div className="admin-input-group" style={{ maxWidth: 90 }}>
      <input
        className="admin-input" type="number" inputMode="numeric" step="1" min="0"
        placeholder={label} aria-label={label} value={value} onChange={e => onChange(e.target.value)}
      />
    </div>
  )
}

function RewardAdder({ call, onSaved }) {
  const [cost, setCost] = useState('')
  return (
    <AddForm
      placeholder="e.g. Extra screen time"
      emojis={REWARD_EMOJIS}
      defaultEmoji="🎁"
      extra={<StarCountInput value={cost} onChange={setCost} />}
      onAdd={async (title, emoji) => {
        const data = await call('/api/admin/rewards', 'POST', { title, emoji, starCost: Number(cost) || 0 })
        if (!data) return false
        onSaved(data)
        setCost('')
      }}
    />
  )
}

function ChallengeAdder({ call, onSaved }) {
  const [stars, setStars] = useState('')
  return (
    <AddForm
      placeholder="e.g. Do 10 push-ups"
      emojis={CHALLENGE_EMOJIS}
      defaultEmoji="💪"
      extra={<StarCountInput value={stars} onChange={setStars} />}
      onAdd={async (title, emoji) => {
        const data = await call('/api/admin/challenges', 'POST', { title, emoji, reward: Number(stars) || 0 })
        if (!data) return false
        onSaved(data)
        setStars('')
      }}
    />
  )
}
