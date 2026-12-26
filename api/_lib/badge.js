const { createHash, timingSafeEqual } = require('crypto')
const { supabase } = require('./supabase')
const { choresFromRow, settingsFromKidRow, starsFor, getTodayKey, getMondayKey } = require('./helpers')
const VERSES = require('../../src/content/verses.json')

// What the wearable badge shows from this dashboard: stars, today's
// chores, rewards, challenges, alarms, today's message and the verse of the
// day. Its key works here and nowhere else, and nothing in this file writes to the database.

const MIN_KEY_LENGTH = 24

const fingerprint = text => createHash('sha256').update(text).digest()

function isBadgeKey(authorization) {
  const right = process.env.BADGE_FEED_KEY || ''
  if (right.length < MIN_KEY_LENGTH) return false // not set up, or too easy to guess
  const given = (authorization || '').replace(/^Bearer /, '')
  return timingSafeEqual(fingerprint(given), fingerprint(right))
}

// The same verse the dashboard shows that day (verseForDate in src/content/verses.js).
const verseFor = dateKey => VERSES[(Date.parse(dateKey) / 86400000) % VERSES.length]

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

// The chores he sees on the dashboard today. Weekend chores only count on
// Saturday and Sunday, and last week's list is over once a new week starts.
function choresToday(chores, today) {
  const daily = chores.weekday?.items || []
  const done = chores.weekday?.completions?.[today] || []
  const { pool = [], active = [], completions = {} } = chores.weekend || {}
  const weekend = [0, 6].includes(new Date(today).getUTCDay()) && chores.currentWeek === getMondayKey()
    ? pool.filter(c => active.includes(c.id))
    : []
  return [
    ...daily.map(c => ({ title: c.name, done: done.includes(c.id) })),
    ...weekend.map(c => ({ title: c.name, done: Boolean(completions?.[c.id]) }))
  ]
}

async function badgeFeed() {
  const kid = pickKid(await rows(supabase.from('kids').select('*')))
  if (!kid) return null
  const settings = settingsFromKidRow(kid)
  const today = getTodayKey()

  const [families, choreRows, balances, alarms, rewards, challenges] = await Promise.all([
    rows(supabase.from('families').select('daily_message').eq('id', kid.family_id)),
    rows(supabase.from('chores').select('*').eq('kid_id', kid.id)),
    rows(supabase.from('balance').select('stars_banked, stars_spent, star_transactions').eq('kid_id', kid.id)),
    rows(supabase.from('alarms').select('*').eq('kid_id', kid.id).order('time')),
    rows(supabase.from('rewards').select('*').eq('kid_id', kid.id).order('star_cost')),
    rows(supabase.from('challenges').select('*').eq('kid_id', kid.id).order('created_at'))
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
    chores: choresToday(chores, today),
    rewards: rewards
      .filter(r => Number(r.star_cost) > 0) // the shop hides the rest too
      .map(r => ({ title: r.title, stars: Number(r.star_cost) })),
    challenges: challenges
      .filter(c => !c.completed)
      .map(c => ({ title: c.title, stars: Math.round(Number(c.reward || 0)) })),
    verse: verseFor(today)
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
