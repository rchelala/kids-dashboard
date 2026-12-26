const test = require('node:test')
const assert = require('node:assert/strict')
const VERSES = require('../src/content/verses.json')

// Stands in for the database. Anything that would change it fails the test.
const NOW = new Date('2027-01-05T15:00:00Z') // Tuesday, 8 AM in Arizona
const KEY = 'a-long-key-only-for-these-tests'
let db, broken
class Query {
  constructor(table) { this.table = table; this.filters = [] }
  select() { return this }
  order() { return this }
  eq(column, value) { this.filters.push(row => row[column] === value); return this }
  is(column, value) { this.filters.push(row => (row[column] ?? null) === value); return this }
  then(done, failed) {
    const answer = broken === this.table
      ? { data: null, error: new Error('down') }
      : { data: db[this.table].filter(row => this.filters.every(f => f(row))), error: null }
    return Promise.resolve(answer).then(done, failed)
  }
}
for (const change of ['insert', 'update', 'delete', 'upsert'])
  Query.prototype[change] = () => { throw new Error(`the badge tried to ${change}`) }
const supabase = {
  from: table => new Query(table),
  auth: { getUser: async () => ({ data: { user: null }, error: new Error('not a family login') }) }
}
require.cache[require.resolve('../api/_lib/supabase')] = { loaded: true, exports: { supabase } }
const handler = require('../api/handler')

async function call({ key = KEY, method = 'GET', path = 'badge/today' } = {}) {
  const res = { code: 200, headers: {}, setHeader(k, v) { this.headers[k] = v }, status(c) { this.code = c; return this }, json(b) { this.body = b } }
  await handler({ method, query: { path }, headers: key ? { authorization: `Bearer ${key}` } : {}, body: {} }, res)
  return res
}

test.beforeEach(t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  t.mock.method(console, 'error', () => {})
  process.env.BADGE_FEED_KEY = KEY
  delete process.env.BADGE_FEED_KID
  broken = null
  db = {
    kids: [{ id: 'k1', family_id: 'f1', name: 'Sam', stars_per_day: 5, allowance_amount: 3, deduction_per_missed_chore: 0.25 }],
    families: [{ id: 'f1', admin_pin: '4321', daily_message: 'Library day' }, { id: 'f2', daily_message: 'Not yours' }],
    chores: [{
      kid_id: 'k1', current_week: '2027-01-04', history: [],
      weekday: { items: [{ id: 'bed', name: 'Make bed' }], completions: { '2027-01-04': ['bed'] } }, weekend: { pool: [{ id: 'mop', name: 'Mop' }, { id: 'dust', name: 'Dust' }, { id: 'old', name: 'Not picked' }], active: ['mop', 'dust'], completions: { mop: true } }
    }],
    balance: [{ kid_id: 'k1', balance: 12, stars_banked: 40, stars_spent: 10, star_transactions: [] }],
    alarms: [
      { kid_id: 'k1', time: '06:45:00', label: 'Wake up!', days: ['mon', 'tue'], enabled: true },
      { kid_id: 'k1', time: '07:30', label: 'Off', days: ['mon'], enabled: false },
      { kid_id: 'k2', time: '09:00', label: 'Not yours', days: ['mon'], enabled: true }
    ],
    rewards: [
      { kid_id: 'k1', title: 'Video games', star_cost: 50 },
      { kid_id: 'k1', title: 'No price yet', star_cost: null },
      { kid_id: 'k2', title: 'Not yours', star_cost: 5 }
    ],
    challenges: [
      { kid_id: 'k1', title: 'Read a book', reward: '1', completed: false },
      { kid_id: 'k1', title: 'Finished', reward: 0, completed: true },
      { kid_id: 'k2', title: 'Not yours', reward: 0, completed: false }
    ]
  }
})

test('sends exactly what the badge shows, and nothing else', async () => {
  const res = await call()
  assert.equal(res.code, 200)
  assert.deepEqual(res.body, {
    schema: 1,
    date: '2027-01-05',
    stars: 35,
    message: 'Library day',
    alarms: [{ time: '06:45', label: 'Wake up!', days: ['mon', 'tue'] }],
    chores: [{ title: 'Make bed', done: false }],
    rewards: [{ title: 'Video games', stars: 50 }],
    challenges: [{ title: 'Read a book', stars: 1 }],
    verse: VERSES[Date.UTC(2027, 0, 5) / 86400000 % VERSES.length]
  })
  assert.equal(res.headers['Cache-Control'], 'private, no-store')
})

test('refuses a missing or wrong key', async () => {
  for (const key of [null, 'wrong', KEY + 'x']) assert.equal((await call({ key })).code, 401)
})

test('stays closed until a long enough key is set', async () => {
  delete process.env.BADGE_FEED_KEY
  assert.equal((await call({ key: null })).code, 401)
  assert.equal((await call({ key: 'undefined' })).code, 401)
  process.env.BADGE_FEED_KEY = 'short'
  assert.equal((await call({ key: 'short' })).code, 401)
})

test("the badge's key opens nothing else", async () => {
  for (const [method, path] of [['GET', 'snapshot'], ['GET', 'families/kids'], ['POST', 'admin/stars/adjust'], ['PUT', 'admin/settings']])
    assert.equal((await call({ method, path })).code, 401)
  for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await call({ method })).code, 405)
})

test('counts stars the same before and after the week is banked', async () => {
  db.chores[0].current_week = '2026-12-28'
  db.chores[0].weekday.completions = { '2026-12-28': ['bed'], '2027-01-03': ['bed'] }
  assert.equal((await call()).body.stars, 40)
  db.chores[0] = { ...db.chores[0], current_week: '2027-01-04', weekday: { items: [{ id: 'bed' }], completions: {} } }
  db.balance[0].stars_banked = 50
  assert.equal((await call()).body.stars, 40)
})

test('weekend chores show only on the weekend they were set for', async t => {
  t.mock.timers.setTime(Date.parse('2027-01-09T15:00:00Z')) // Saturday
  const daily = { title: 'Make bed', done: false }
  assert.deepEqual((await call()).body.chores, [daily, { title: 'Mop', done: true }, { title: 'Dust', done: false }])
  db.chores[0].current_week = '2026-12-28'
  assert.deepEqual((await call()).body.chores, [daily])
})

test('never shows fewer than zero stars', async () => {
  db.balance[0].stars_spent = 100
  assert.equal((await call()).body.stars, 0)
})

test('works before any chores were set up', async () => {
  db.chores = []
  assert.equal((await call()).body.stars, 30)
})

test('asks which kid when there are several', async () => {
  db.kids.push({ ...db.kids[0], id: 'k2', name: 'Alex' })
  assert.equal((await call()).code, 409)
  process.env.BADGE_FEED_KID = 'alex'
  assert.deepEqual((await call()).body.alarms.map(a => a.label), ['Not yours'])
  process.env.BADGE_FEED_KID = 'Nobody'
  assert.equal((await call()).code, 409)
})

test('a database problem is an error, never an empty answer', async () => {
  for (broken of ['kids', 'families', 'chores', 'balance', 'alarms', 'rewards', 'challenges'])
    assert.equal((await call()).code, 500)
})
