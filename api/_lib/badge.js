const { createHash, timingSafeEqual } = require('crypto')
const { supabase } = require('./supabase')
const { choresFromRow, settingsFromKidRow, starsFor, getTodayKey, getMondayKey, getICalEvents } = require('./helpers')

// What the wearable badge shows from this dashboard: stars, alarms, today's
// message and the calendar for the coming week. Its key works here and nowhere
// else, and nothing in this file writes to the database.

const DAYS_AHEAD = 7
const MIN_KEY_LENGTH = 24

const fingerprint = text => createHash('sha256').update(text).digest()

function isBadgeKey(authorization) {
  const right = process.env.BADGE_FEED_KEY || ''
  if (right.length < MIN_KEY_LENGTH) return false // not set up, or too easy to guess
  const given = (authorization || '').replace(/^Bearer /, '')
  return timingSafeEqual(fingerprint(given), fingerprint(right))
}

function addDays(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split('T')[0]
}

async function rows(query) {
  const { data, error } = await query
  if (error) throw error
  return data || []
}

// The only kid, or the one named in BADGE_FEED_KID when there are several.
function pickKid(kids) {
  const name = (process.env.BADGE_FEED_KID || '').trim().toLowerCase()
  if (!name) return kids.length === 1 ? kids[0] : null
  const named = kids.filter(k => k.name.trim().toLowerCase() === name)
  return named.length === 1 ? named[0] : null
}

async function badgeFeed() {
  const kid = pickKid(await rows(supabase.from('kids').select('*')))
  if (!kid) return null
  const settings = settingsFromKidRow(kid)
  const today = getTodayKey()
  const lastDay = addDays(today, DAYS_AHEAD - 1)

  const [families, choreRows, balances, alarms, localEvents, icalEvents] = await Promise.all([
    rows(supabase.from('families').select('daily_message').eq('id', kid.family_id)),
    rows(supabase.from('chores').select('*').eq('kid_id', kid.id)),
    rows(supabase.from('balance').select('stars_banked, stars_spent, star_transactions').eq('kid_id', kid.id)),
    rows(supabase.from('alarms').select('*').eq('kid_id', kid.id).order('time')),
    rows(supabase.from('calendar_events').select('*').eq('family_id', kid.family_id).is('source', null)),
    getICalEvents(settings.icalUrl)
  ])

  // Early on a Monday the chores can still hold last week. That week's stars
  // count the same before and after the dashboard banks them, so this only reads.
  const chores = choreRows[0]
    ? choresFromRow(choreRows[0])
    : { currentWeek: getMondayKey(), weekday: { items: [] }, weekend: {} }
  const stars = await starsFor(kid.id, chores, settings, balances[0] || null)

  return {
    schema: 1,
    date: today,
    stars: Math.max(0, stars.balance),
    message: families[0]?.daily_message || '',
    alarms: alarms
      .filter(a => a.enabled && a.days?.length)
      .map(a => ({ time: a.time.slice(0, 5), label: a.label || '', days: a.days })),
    events: [...localEvents, ...icalEvents]
      .filter(e => e.date >= today && e.date <= lastDay)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(e => ({ date: e.date, title: e.title }))
  }
}

// GET /api/badge/today
async function answerBadge(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (!isBadgeKey(req.headers.authorization)) return res.status(401).json({ error: 'Unauthorized' })
  if (req.method !== 'GET') return res.status(405).json({ error: 'Read-only' })
  const feed = await badgeFeed()
  if (!feed) return res.status(409).json({ error: 'Set BADGE_FEED_KID to the name of the kid with the badge' })
  return res.json(feed)
}

module.exports = { answerBadge }
