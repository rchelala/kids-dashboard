const { supabase } = require('./supabase')

let ical = null
try { ical = require('node-ical') } catch (_) {}

// ── Date helpers ──────────────────────────────────────────────────────────────

// Arizona is UTC-7 year-round (no daylight saving time)
function getArizonaDate() {
  return new Date(Date.now() - 7 * 60 * 60 * 1000)
}

function getMondayKey() {
  const now = getArizonaDate()
  const day = now.getUTCDay()
  const diff = day === 0 ? -6 : 1 - day
  now.setUTCDate(now.getUTCDate() + diff)
  return now.toISOString().split('T')[0]
}

function getTodayKey() {
  return getArizonaDate().toISOString().split('T')[0]
}

// Every YYYY-MM-DD key from startKey through endKey, inclusive. Works purely on
// date strings (parsed as UTC midnight) so the server's own timezone never
// leaks in.
function dateKeysBetween(startKey, endKey) {
  const keys = []
  const d = new Date(`${startKey}T00:00:00Z`)
  const end = new Date(`${endKey}T00:00:00Z`)
  while (d <= end) {
    keys.push(d.toISOString().split('T')[0])
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return keys
}

// The days of a chore week that have happened so far: Monday through today
// (Arizona), never past that week's Sunday. The cap matters at the weekly
// rollover, when "today" is already in the next week.
function elapsedWeekDays(weekStartKey) {
  const sunday = new Date(`${weekStartKey}T00:00:00Z`)
  sunday.setUTCDate(sunday.getUTCDate() + 6)
  const sundayKey = sunday.toISOString().split('T')[0]
  const today = getTodayKey()
  return dateKeysBetween(weekStartKey, today < sundayKey ? today : sundayKey)
}

// ── Settings (from kids table) ────────────────────────────────────────────────

function settingsFromKidRow(row) {
  return {
    childName: row.name,
    kidEmoji: row.emoji,
    allowanceAmount: Number(row.allowance_amount),
    deductionPerMissedChore: Number(row.deduction_per_missed_chore),
    starsPerDay: Number(row.stars_per_day ?? 5),
    icalUrl: row.ical_url,
    rewardDescription: row.reward_description || ''
  }
}

async function getSettings(kidId) {
  const { data } = await supabase.from('kids').select('*').eq('id', kidId).single()
  return data ? settingsFromKidRow(data) : null
}

async function updateSettings(kidId, updates) {
  const dbUpdates = {}
  if (updates.childName !== undefined) dbUpdates.name = updates.childName
  if (updates.allowanceAmount !== undefined) dbUpdates.allowance_amount = updates.allowanceAmount
  if (updates.deductionPerMissedChore !== undefined) dbUpdates.deduction_per_missed_chore = updates.deductionPerMissedChore
  if (updates.starsPerDay !== undefined) dbUpdates.stars_per_day = updates.starsPerDay
  if (updates.icalUrl !== undefined) dbUpdates.ical_url = updates.icalUrl
  if (updates.rewardDescription !== undefined) dbUpdates.reward_description = updates.rewardDescription
  const { data } = await supabase.from('kids').update(dbUpdates).eq('id', kidId).select().single()
  return data ? settingsFromKidRow(data) : null
}

// ── Family info ───────────────────────────────────────────────────────────────

async function getFamilyInfo(familyId) {
  const { data } = await supabase.from('families').select('admin_pin, daily_message').eq('id', familyId).single()
  return data ? { adminPin: data.admin_pin, dailyMessage: data.daily_message || '' } : null
}

async function updateFamilyInfo(familyId, updates) {
  const dbUpdates = {}
  if (updates.adminPin !== undefined) dbUpdates.admin_pin = updates.adminPin
  if (updates.dailyMessage !== undefined) dbUpdates.daily_message = updates.dailyMessage
  await supabase.from('families').update(dbUpdates).eq('id', familyId)
}

// ── Chores ────────────────────────────────────────────────────────────────────

const EMPTY_CHORES = () => ({
  weekday: { items: [], completions: {} },
  weekend: { pool: [], active: [], completions: {} },
  celebration_shown: {},
  weekend_celebration_shown: false,
  history: []
})

function choresFromRow(data) {
  return {
    currentWeek: data.current_week,
    weekday: data.weekday,
    weekend: data.weekend,
    celebrationShown: data.celebration_shown,
    weekendCelebrationShown: data.weekend_celebration_shown,
    history: data.history || []
  }
}

function choresToRow(chores) {
  return {
    current_week: chores.currentWeek,
    weekday: chores.weekday,
    weekend: chores.weekend,
    celebration_shown: chores.celebrationShown,
    weekend_celebration_shown: chores.weekendCelebrationShown,
    history: chores.history
  }
}

async function getChoresRaw(kidId) {
  // select() without .single() so duplicate rows don't cause a failure
  const { data: rows } = await supabase.from('chores').select('*').eq('kid_id', kidId)
  let data = rows?.[0] || null
  if (!data) {
    const { data: seeded, error: seedError } = await supabase.from('chores')
      .insert({ kid_id: kidId, current_week: getMondayKey(), ...EMPTY_CHORES() })
      .select().single()
    if (seedError) throw seedError
    data = seeded
  }
  return choresFromRow(data)
}

async function writeChores(chores, kidId) {
  const payload = choresToRow(chores)
  const { data: rows, error } = await supabase.from('chores').update(payload).eq('kid_id', kidId).select('kid_id')
  if (error) throw error
  if (!rows || rows.length === 0) {
    const { error: ie } = await supabase.from('chores').insert({ kid_id: kidId, ...payload })
    if (ie) throw ie
  }
}

// ── Earnings ──────────────────────────────────────────────────────────────────

// Daily chores are due every day of the week, weekends included.
function calculateEarnings(chores, settings) {
  const deduction = settings.deductionPerMissedChore ?? 0.25
  const base = settings.allowanceAmount ?? 3
  const days = elapsedWeekDays(chores.currentWeek)

  const weekdayItems = chores.weekday.items
  const weekdayCompletions = chores.weekday.completions || {}
  const possibleWeekday = days.length * weekdayItems.length
  let actualWeekday = 0
  for (const day of days) {
    actualWeekday += (weekdayCompletions[day] || []).length
  }

  const activeWeekend = chores.weekend.active || []
  const weekendCompletions = chores.weekend.completions || {}
  const possibleWeekend = activeWeekend.length
  const actualWeekend = activeWeekend.filter(id => weekendCompletions[id]).length

  const totalPossible = possibleWeekday + possibleWeekend
  const totalActual = actualWeekday + actualWeekend
  const totalMissed = totalPossible - totalActual
  const earnings = Math.max(0, Math.round((base - totalMissed * deduction) * 100) / 100)

  return {
    earnings, totalPossible, totalActual, totalMissed,
    weekdayStats: { elapsedDays: days.length, possible: possibleWeekday, actual: actualWeekday },
    weekendStats: { possible: possibleWeekend, actual: actualWeekend }
  }
}

// ── Stars ─────────────────────────────────────────────────────────────────────

// Stars for the CURRENT week, derived fresh from chore state on every call.
//
// Stars are never incremented by a chore toggle. Incrementing on toggle would
// double-credit on uncheck/recheck; deriving makes it idempotent. Stars are only
// *written* when banked at the weekly rollover, by parent adjustments, and by
// challenges.
//
// Earning is all-or-nothing per day: a partial day earns nothing. The weekend
// list counts as one extra "day".
function computeWeekStars(chores, settings) {
  const starsPerDay = Number(settings?.starsPerDay ?? 5)
  const weekdayItems = chores.weekday?.items || []
  const weekdayCompletions = chores.weekday?.completions || {}

  let completedDays = 0
  if (weekdayItems.length > 0) {
    for (const day of elapsedWeekDays(chores.currentWeek)) {
      const done = weekdayCompletions[day] || []
      if (weekdayItems.every(item => done.includes(item.id))) completedDays++
    }
  }

  const activeWeekend = chores.weekend?.active || []
  const weekendCompletions = chores.weekend?.completions || {}
  if (activeWeekend.length > 0 && activeWeekend.every(id => weekendCompletions[id])) {
    completedDays++
  }

  return { stars: completedDays * starsPerDay, completedDays, starsPerDay }
}

// The kid's live star position: banked + this week's derived stars, less what's
// been spent. `balance` can dip negative if a kid redeems and then unchecks a
// chore; it's clamped only for display and self-heals.
//
// Pass `balanceRow` when the caller already has the kid's balance row.
async function starsFor(kidId, chores, settings, balanceRow) {
  let data = balanceRow
  if (data === undefined) {
    const res = await supabase.from('balance')
      .select('stars_banked, stars_spent, star_transactions')
      .eq('kid_id', kidId).single()
    data = res.data
  }

  const banked = Number(data?.stars_banked || 0)
  const spent = Number(data?.stars_spent || 0)
  const week = computeWeekStars(chores, settings)
  const earned = banked + week.stars

  return {
    balance: earned - spent,
    earned,
    banked,
    spent,
    thisWeek: week.stars,
    completedDays: week.completedDays,
    starsPerDay: week.starsPerDay,
    transactions: data?.star_transactions || []
  }
}

function formatMoneyRow(row) {
  return row
    ? { balance: Number(row.balance), transactions: row.transactions || [] }
    : { balance: 0, transactions: [] }
}

// Keep stored transaction lists from growing forever. Entries still waiting for
// a parent (status 'pending') are never trimmed; the oldest others go first.
function capList(list, max = 50) {
  if (list.length <= max) return list
  const pendingCount = list.filter(t => t.status === 'pending').length
  let drop = list.length - max
  return list.filter(t => {
    if (drop > 0 && t.status !== 'pending') { drop--; return false }
    return true
  }).slice(-Math.max(max, pendingCount))
}

// ── Weekly reset ──────────────────────────────────────────────────────────────

// Rolls the chore week over the first time anything asks for it in a new week.
// Pass `settings` when the caller already has them, to skip a query.
async function checkAndResetChores(kidId, settings) {
  const chores = await getChoresRaw(kidId)
  const currentWeek = getMondayKey()
  if (chores.currentWeek === currentWeek) return chores

  if (!settings) settings = await getSettings(kidId)
  const lastWeek = chores.currentWeek
  const lastEarnings = calculateEarnings(chores, settings)
  const lastStars = computeWeekStars(chores, settings)

  const reset = {
    ...chores,
    currentWeek,
    weekday: { ...chores.weekday, completions: {} },
    weekend: { ...chores.weekend, active: [], completions: {} },
    celebrationShown: {},
    weekendCelebrationShown: false,
    history: [...(chores.history || []), {
      week: lastWeek, ...lastEarnings, stars: lastStars.stars, archivedAt: new Date().toISOString()
    }].slice(-10)
  }

  // Claim the rollover: the update only matches while current_week still holds
  // last week, so if two requests race on Monday morning exactly one wins.
  // Only the winner banks stars and deposits the allowance.
  const { data: claimed, error } = await supabase.from('chores')
    .update(choresToRow(reset))
    .eq('kid_id', kidId)
    .eq('current_week', lastWeek)
    .select('kid_id')
  if (error) throw error
  if (!claimed || claimed.length === 0) return getChoresRaw(kidId)

  if (lastStars.stars > 0 || lastEarnings.earnings > 0) {
    const { data: bal } = await supabase.from('balance').select('*').eq('kid_id', kidId).single()
    if (bal) {
      const updates = { stars_banked: Number(bal.stars_banked || 0) + lastStars.stars }
      if (lastEarnings.earnings > 0) {
        updates.balance = Math.round((Number(bal.balance || 0) + lastEarnings.earnings) * 100) / 100
        updates.transactions = capList([...(bal.transactions || []), {
          id: `tx${Date.now()}`, type: 'earn', amount: lastEarnings.earnings,
          note: `Allowance — week of ${lastWeek}`, date: getTodayKey()
        }])
      }
      await supabase.from('balance').update(updates).eq('kid_id', kidId)
    }
  }
  return reset
}

// ── iCal ──────────────────────────────────────────────────────────────────────

// One cache entry per feed URL, so kids with different calendars don't evict
// each other. Lives only as long as the warm serverless instance.
const calendarCache = new Map()

// All-day events arrive as UTC midnight; timed events need shifting to Arizona
// time or an evening event lands on the next day.
function eventDateKey(start) {
  if (start.dateOnly) return start.toISOString().split('T')[0]
  return new Date(start.getTime() - 7 * 60 * 60 * 1000).toISOString().split('T')[0]
}

async function fetchICalEvents(url) {
  if (!ical) return []
  try {
    const raw = await ical.async.fromURL(url)
    const todayKey = getTodayKey()
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() + 90)
    const results = []
    for (const key in raw) {
      const ev = raw[key]
      if (ev.type !== 'VEVENT' || !ev.start || ev.start > cutoff) continue
      const date = eventDateKey(ev.start)
      if (date < todayKey) continue
      results.push({
        id: ev.uid || key,
        title: ev.summary || 'Event',
        date,
        emoji: '📅',
        color: '#60A5FA',
        source: 'ical'
      })
    }
    return results.sort((a, b) => a.date.localeCompare(b.date))
  } catch (err) {
    console.error('iCal fetch error:', err.message)
    return []
  }
}

async function getICalEvents(icalUrl) {
  if (!icalUrl) return []
  const cached = calendarCache.get(icalUrl)
  if (cached && Date.now() - cached.lastFetched < 30 * 60 * 1000) return cached.events
  const events = await fetchICalEvents(icalUrl)
  calendarCache.set(icalUrl, { events, lastFetched: Date.now() })
  return events
}

module.exports = {
  getMondayKey,
  getTodayKey,
  settingsFromKidRow,
  getSettings,
  updateSettings,
  getFamilyInfo,
  updateFamilyInfo,
  choresFromRow,
  getChoresRaw,
  writeChores,
  calculateEarnings,
  computeWeekStars,
  starsFor,
  formatMoneyRow,
  capList,
  checkAndResetChores,
  getICalEvents
}
