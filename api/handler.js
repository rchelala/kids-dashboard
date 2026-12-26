const {
  getMondayKey, getTodayKey, settingsFromKidRow, updateSettings,
  getFamilyInfo, updateFamilyInfo,
  getChoresRaw, writeChores, calculateEarnings, starsFor, formatMoneyRow, capList,
  checkAndResetChores, getICalEvents
} = require('./_lib/helpers')
const { supabase } = require('./_lib/supabase')
const { answerBadge } = require('./_lib/badge')

// Stars for a finished workout break, paid once a parent approves it.
const STARS_PER_WORKOUT = 3

// ── Auth ──────────────────────────────────────────────────────────────────────

async function getAuthContext(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  if (!token) return null
  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) return null
  const { data: member } = await supabase
    .from('family_members')
    .select('family_id')
    .eq('user_id', user.id)
    .single()
  return { kidId: req.headers['x-kid-id'] || null, familyId: member?.family_id || null }
}

// ── Small query helpers ───────────────────────────────────────────────────────

const listKids = familyId =>
  supabase.from('kids').select('*').eq('family_id', familyId).order('created_at').then(r => r.data || [])
const listAlarms = kidId =>
  supabase.from('alarms').select('*').eq('kid_id', kidId).order('time').then(r => r.data || [])
const listLocalEvents = familyId =>
  supabase.from('calendar_events').select('*').eq('family_id', familyId).is('source', null).then(r => r.data || [])
const listChallenges = kidId =>
  supabase.from('challenges').select('*').eq('kid_id', kidId).order('created_at').then(r => r.data || [])
const listRewards = kidId =>
  supabase.from('rewards').select('*').eq('kid_id', kidId).order('created_at').then(r => r.data || [])
const getBalanceRow = kidId =>
  supabase.from('balance').select('*').eq('kid_id', kidId).single().then(r => r.data)

function nonNegativeInt(value) {
  const n = Math.round(Number(value || 0))
  return isNaN(n) || n < 0 ? null : n
}

// Chores plus everything derived from them, in the shape the dashboard expects.
async function choresResponse(kidId, chores, settings, balanceRow) {
  const stars = await starsFor(kidId, chores, settings, balanceRow)
  return {
    ...chores,
    earnings: calculateEarnings(chores, settings),
    stars,
    todayCompletions: chores.weekday.completions[getTodayKey()] || []
  }
}

// ── Main handler ──────────────────────────────────────────────────────────────

module.exports = async function handler(req, res) {
  const slug = (req.query.path || '').split('/').filter(Boolean)
  const path = slug.join('/')
  const method = req.method

  try {
    // The badge has its own key, which works for this one address only.
    if (path === 'badge/today') return await answerBadge(req, res)

    const auth = await getAuthContext(req)
    if (!auth) return res.status(401).json({ error: 'Unauthorized' })
    const { kidId, familyId } = auth
    if (!familyId) return res.status(403).json({ error: 'No family' })

    // ── FAMILY-SCOPED ─────────────────────────────────────────────────────────

    // GET /api/families/kids
    if (method === 'GET' && path === 'families/kids') {
      return res.json(await listKids(familyId))
    }

    // POST /api/families/kids — add a kid
    if (method === 'POST' && path === 'families/kids') {
      const { kidName, kidEmoji } = req.body
      if (!kidName) return res.status(400).json({ error: 'Kid name required' })
      const { data: kid } = await supabase
        .from('kids')
        .insert({ family_id: familyId, name: kidName, emoji: kidEmoji || '⭐' })
        .select()
        .single()
      await Promise.all([
        supabase.from('chores').insert({
          kid_id: kid.id,
          current_week: getMondayKey(),
          weekday: { items: [], completions: {} },
          weekend: { pool: [], active: [], completions: {} },
          celebration_shown: {},
          weekend_celebration_shown: false,
          history: []
        }),
        supabase.from('balance').insert({ kid_id: kid.id, balance: 0, transactions: [] })
      ])
      return res.json(await listKids(familyId))
    }

    // DELETE /api/families/kids/:id — remove a kid and all their data
    if (method === 'DELETE' && slug[0] === 'families' && slug[1] === 'kids' && slug[2]) {
      const targetKidId = slug[2]
      const { data: kidCheck } = await supabase.from('kids').select('id').eq('id', targetKidId).eq('family_id', familyId).single()
      if (!kidCheck) return res.status(403).json({ error: 'Kid not in family' })
      await Promise.all(['chores', 'balance', 'alarms', 'challenges', 'rewards'].map(t =>
        supabase.from(t).delete().eq('kid_id', targetKidId)
      ))
      await supabase.from('kids').delete().eq('id', targetKidId)
      return res.json(await listKids(familyId))
    }

    // POST /api/admin/login — verify the PIN for the settings panel
    if (method === 'POST' && path === 'admin/login') {
      const family = await getFamilyInfo(familyId)
      if (req.body.password === family.adminPin) return res.json({ success: true })
      return res.status(401).json({ success: false, message: 'Wrong PIN' })
    }

    // POST /api/admin/calendar — manual events are shared by the whole family
    if (method === 'POST' && path === 'admin/calendar') {
      await supabase.from('calendar_events').insert({
        family_id: familyId,
        id: `ev${Date.now()}`,
        title: req.body.title,
        date: req.body.date,
        emoji: req.body.emoji || '📅',
        color: req.body.color || '#4ECDC4'
      })
      return res.json(await listLocalEvents(familyId))
    }

    // DELETE /api/admin/calendar/:id
    if (method === 'DELETE' && slug[0] === 'admin' && slug[1] === 'calendar' && slug[2]) {
      await supabase.from('calendar_events').delete().eq('id', slug[2]).eq('family_id', familyId)
      return res.json(await listLocalEvents(familyId))
    }

    // ── KID-SCOPED (require x-kid-id) ─────────────────────────────────────────

    if (!kidId) return res.status(400).json({ error: 'x-kid-id header required' })

    // Validating the kid also fetches their settings, so nothing below needs to
    // re-read the kids table.
    const { data: kidRow } = await supabase
      .from('kids')
      .select('*')
      .eq('id', kidId)
      .eq('family_id', familyId)
      .single()
    if (!kidRow) return res.status(403).json({ error: 'Kid not in family' })
    const settings = settingsFromKidRow(kidRow)

    // GET /api/snapshot — everything the dashboard (and the admin panel) needs
    if (method === 'GET' && path === 'snapshot') {
      const [[chores, balanceRow], family, alarms, localEvents, challenges, rewards, icalEvents] = await Promise.all([
        // Balance is read after the rollover check, which may deposit into it.
        checkAndResetChores(kidId, settings).then(c => getBalanceRow(kidId).then(b => [c, b])),
        getFamilyInfo(familyId),
        listAlarms(kidId),
        listLocalEvents(familyId),
        listChallenges(kidId),
        listRewards(kidId),
        getICalEvents(settings.icalUrl)
      ])
      const { stars, ...choresOut } = await choresResponse(kidId, chores, settings, balanceRow)
      res.setHeader('Cache-Control', 'private, no-store')
      return res.json({
        chores: choresOut,
        alarms,
        events: [...localEvents, ...icalEvents].sort((a, b) => a.date.localeCompare(b.date)),
        settings: { ...settings, dailyMessage: family?.dailyMessage || '' },
        balance: formatMoneyRow(balanceRow),
        challenges,
        rewards,
        stars
      })
    }

    // PUT /api/admin/settings
    if (method === 'PUT' && path === 'admin/settings') {
      const b = req.body
      const kidUpdates = {}
      const familyUpdates = {}
      if (b.childName !== undefined) {
        if (!String(b.childName).trim()) return res.status(400).json({ error: 'Name required' })
        kidUpdates.childName = String(b.childName).trim()
      }
      if (b.allowanceAmount !== undefined) kidUpdates.allowanceAmount = Number(b.allowanceAmount)
      if (b.deductionPerMissedChore !== undefined) kidUpdates.deductionPerMissedChore = Number(b.deductionPerMissedChore)
      if (b.starsPerDay !== undefined) {
        const sp = nonNegativeInt(b.starsPerDay)
        if (sp === null) return res.status(400).json({ error: 'Invalid stars per day' })
        kidUpdates.starsPerDay = sp
      }
      if (b.icalUrl !== undefined) kidUpdates.icalUrl = b.icalUrl
      if (b.adminPin !== undefined) familyUpdates.adminPin = b.adminPin
      if (b.dailyMessage !== undefined) familyUpdates.dailyMessage = b.dailyMessage
      const updated = Object.keys(kidUpdates).length > 0 ? await updateSettings(kidId, kidUpdates) : settings
      if (Object.keys(familyUpdates).length > 0) await updateFamilyInfo(familyId, familyUpdates)
      const family = await getFamilyInfo(familyId)
      return res.json({ ...updated, dailyMessage: family?.dailyMessage || '' })
    }

    // POST /api/chores/weekday/:id/toggle
    if (method === 'POST' && slug[0] === 'chores' && slug[1] === 'weekday' && slug[3] === 'toggle') {
      const id = slug[2]
      const chores = await checkAndResetChores(kidId, settings)
      const today = getTodayKey()
      const done = chores.weekday.completions[today] || []
      chores.weekday.completions[today] = done.includes(id) ? done.filter(x => x !== id) : [...done, id]
      const [, balanceRow] = await Promise.all([writeChores(chores, kidId), getBalanceRow(kidId)])
      return res.json(await choresResponse(kidId, chores, settings, balanceRow))
    }

    // POST /api/chores/weekend/:id/toggle
    if (method === 'POST' && slug[0] === 'chores' && slug[1] === 'weekend' && slug[3] === 'toggle') {
      const id = slug[2]
      const chores = await checkAndResetChores(kidId, settings)
      if (!chores.weekend.completions) chores.weekend.completions = {}
      chores.weekend.completions[id] = !chores.weekend.completions[id]
      const [, balanceRow] = await Promise.all([writeChores(chores, kidId), getBalanceRow(kidId)])
      return res.json(await choresResponse(kidId, chores, settings, balanceRow))
    }

    // POST /api/chores/celebration-shown
    if (method === 'POST' && path === 'chores/celebration-shown') {
      const chores = await getChoresRaw(kidId)
      const { type, date } = req.body
      if (type === 'weekend') {
        chores.weekendCelebrationShown = true
      } else {
        if (!chores.celebrationShown) chores.celebrationShown = {}
        chores.celebrationShown[date || getTodayKey()] = true
      }
      await writeChores(chores, kidId)
      return res.json({ success: true })
    }

    // POST /api/admin/alarms
    if (method === 'POST' && path === 'admin/alarms') {
      await supabase.from('alarms').insert({
        kid_id: kidId,
        id: `al${Date.now()}`,
        time: req.body.time,
        label: req.body.label || 'Wake up!',
        days: req.body.days || ['mon', 'tue', 'wed', 'thu', 'fri'],
        enabled: true,
        sound: req.body.sound || 'rocket'
      })
      return res.json(await listAlarms(kidId))
    }

    // PUT or DELETE /api/admin/alarms/:id
    if ((method === 'PUT' || method === 'DELETE') && slug[0] === 'admin' && slug[1] === 'alarms' && slug[2]) {
      if (method === 'PUT') {
        const updates = {}
        for (const k of ['time', 'label', 'days', 'enabled', 'sound']) {
          if (req.body[k] !== undefined) updates[k] = req.body[k]
        }
        await supabase.from('alarms').update(updates).eq('id', slug[2]).eq('kid_id', kidId)
      } else {
        await supabase.from('alarms').delete().eq('id', slug[2]).eq('kid_id', kidId)
      }
      return res.json(await listAlarms(kidId))
    }

    // POST /api/admin/balance/adjust — positive adds money, negative records a spend
    if (method === 'POST' && path === 'admin/balance/adjust') {
      const amount = Math.round(Number(req.body.amount) * 100) / 100
      if (isNaN(amount) || amount === 0) return res.status(400).json({ error: 'Enter an amount' })
      const data = await getBalanceRow(kidId)
      const newBalance = Math.round((Number(data?.balance || 0) + amount) * 100) / 100
      const note = typeof req.body.note === 'string' ? req.body.note.trim() : ''
      const transactions = capList([...(data?.transactions || []), {
        id: `tx${Date.now()}`,
        type: amount < 0 ? 'spend' : 'adjust',
        amount: Math.abs(amount),
        note: note || (amount < 0 ? 'Spent' : 'Added'),
        date: getTodayKey()
      }])
      await supabase.from('balance').update({ balance: newBalance, transactions }).eq('kid_id', kidId)
      return res.json({ balance: newBalance, transactions })
    }

    // POST /api/admin/stars/adjust — parent adds (positive) or removes (negative)
    // stars. Goes into stars_banked, since this week's stars are derived from
    // chores and can't be written directly.
    if (method === 'POST' && path === 'admin/stars/adjust') {
      const amount = Math.round(Number(req.body.amount))
      if (isNaN(amount) || amount === 0) return res.status(400).json({ error: 'Enter a number of stars' })

      const chores = await checkAndResetChores(kidId, settings)
      const current = await starsFor(kidId, chores, settings)
      if (amount < 0 && -amount > Math.max(0, current.balance)) {
        return res.status(400).json({ error: `Only ${Math.max(0, current.balance)} stars to remove` })
      }

      const note = typeof req.body.note === 'string' ? req.body.note.trim() : ''
      const transactions = capList([...current.transactions, {
        id: `st${Date.now()}`,
        type: 'adjust',
        amount,
        title: note || (amount > 0 ? 'Bonus stars' : 'Stars removed'),
        emoji: amount > 0 ? '🌟' : '➖',
        date: getTodayKey()
      }])
      await supabase.from('balance')
        .update({ stars_banked: current.banked + amount, star_transactions: transactions })
        .eq('kid_id', kidId)

      return res.json(await starsFor(kidId, chores, settings))
    }

    // POST /api/admin/chores/weekday
    if (method === 'POST' && path === 'admin/chores/weekday') {
      const chores = await getChoresRaw(kidId)
      chores.weekday.items.push({ id: `wd${Date.now()}`, name: req.body.name, emoji: req.body.emoji || '✅' })
      await writeChores(chores, kidId)
      return res.json(chores)
    }

    // DELETE /api/admin/chores/weekday/:id
    if (method === 'DELETE' && slug[0] === 'admin' && slug[1] === 'chores' && slug[2] === 'weekday' && slug[3]) {
      const chores = await getChoresRaw(kidId)
      chores.weekday.items = chores.weekday.items.filter(c => c.id !== slug[3])
      await writeChores(chores, kidId)
      return res.json(chores)
    }

    // POST /api/admin/chores/reset — clear this week's check marks
    if (method === 'POST' && path === 'admin/chores/reset') {
      const chores = await getChoresRaw(kidId)
      chores.weekday = { ...chores.weekday, completions: {} }
      chores.weekend = { ...chores.weekend, active: [], completions: {} }
      chores.currentWeek = getMondayKey()
      chores.celebrationShown = {}
      chores.weekendCelebrationShown = false
      await writeChores(chores, kidId)
      return res.json(chores)
    }

    // POST /api/admin/chores/weekend/pool
    if (method === 'POST' && path === 'admin/chores/weekend/pool') {
      const chores = await getChoresRaw(kidId)
      chores.weekend.pool.push({ id: `we${Date.now()}`, name: req.body.name, emoji: req.body.emoji || '✅' })
      await writeChores(chores, kidId)
      return res.json(chores)
    }

    // DELETE /api/admin/chores/weekend/pool/:id
    if (method === 'DELETE' && slug[0] === 'admin' && slug[1] === 'chores' && slug[2] === 'weekend' && slug[3] === 'pool' && slug[4]) {
      const chores = await getChoresRaw(kidId)
      const id = slug[4]
      chores.weekend.pool = chores.weekend.pool.filter(c => c.id !== id)
      chores.weekend.active = chores.weekend.active.filter(a => a !== id)
      if (chores.weekend.completions) delete chores.weekend.completions[id]
      await writeChores(chores, kidId)
      return res.json(chores)
    }

    // POST /api/admin/chores/weekend/activate
    if (method === 'POST' && path === 'admin/chores/weekend/activate') {
      const chores = await getChoresRaw(kidId)
      chores.weekend.active = req.body.active || []
      const completions = {}
      for (const id of chores.weekend.active) completions[id] = chores.weekend.completions?.[id] || false
      chores.weekend.completions = completions
      chores.weekendCelebrationShown = false
      await writeChores(chores, kidId)
      return res.json(chores)
    }

    // POST /api/admin/chores/weekend/custom — one-off chore, active immediately
    if (method === 'POST' && path === 'admin/chores/weekend/custom') {
      const chores = await getChoresRaw(kidId)
      const newChore = { id: `we${Date.now()}`, name: req.body.name, emoji: req.body.emoji || '✅', temporary: true }
      chores.weekend.pool.push(newChore)
      chores.weekend.active.push(newChore.id)
      chores.weekend.completions[newChore.id] = false
      chores.weekendCelebrationShown = false
      await writeChores(chores, kidId)
      return res.json(chores)
    }

    // POST /api/admin/challenges — `reward` is a number of stars
    if (method === 'POST' && path === 'admin/challenges') {
      const { title, emoji, reward } = req.body
      if (!title) return res.status(400).json({ error: 'Title required' })
      const stars = nonNegativeInt(reward)
      if (stars === null) return res.status(400).json({ error: 'Invalid star reward' })
      await supabase.from('challenges').insert({
        id: `ch${Date.now()}`,
        kid_id: kidId,
        title,
        emoji: emoji || '💪',
        reward: stars,
        completed: false
      })
      return res.json(await listChallenges(kidId))
    }

    // DELETE /api/admin/challenges/:id
    if (method === 'DELETE' && slug[0] === 'admin' && slug[1] === 'challenges' && slug[2]) {
      await supabase.from('challenges').delete().eq('id', slug[2]).eq('kid_id', kidId)
      return res.json(await listChallenges(kidId))
    }

    // POST /api/admin/challenges/reset — uncheck all so they can be done again.
    // Stars already earned are kept.
    if (method === 'POST' && path === 'admin/challenges/reset') {
      await supabase.from('challenges').update({ completed: false }).eq('kid_id', kidId)
      return res.json(await listChallenges(kidId))
    }

    // POST /api/challenges/:id/complete — kid toggles a challenge. Checking it
    // banks its stars; unchecking takes them back, so tapping can't farm stars.
    if (method === 'POST' && slug[0] === 'challenges' && slug[2] === 'complete') {
      const id = slug[1]
      const { data: challenge } = await supabase.from('challenges').select('*').eq('id', id).eq('kid_id', kidId).single()
      if (!challenge) return res.status(404).json({ error: 'Not found' })
      const nowCompleted = !challenge.completed
      const reward = Math.round(Number(challenge.reward || 0))

      const [chores, balanceRow] = await Promise.all([
        checkAndResetChores(kidId, settings),
        getBalanceRow(kidId),
        supabase.from('challenges').update({ completed: nowCompleted }).eq('id', id).eq('kid_id', kidId)
      ])

      let row = balanceRow
      if (reward > 0 && balanceRow) {
        let transactions = [...(balanceRow.star_transactions || [])]
        if (nowCompleted) {
          transactions.push({
            id: `st${Date.now()}`, type: 'challenge', challengeId: id, amount: reward,
            title: challenge.title, emoji: challenge.emoji, date: getTodayKey()
          })
        } else {
          // Undo the matching credit rather than logging a second line.
          const idx = transactions.map(t => t.challengeId).lastIndexOf(id)
          if (idx !== -1) transactions.splice(idx, 1)
        }
        transactions = capList(transactions)
        const banked = Number(balanceRow.stars_banked || 0) + (nowCompleted ? reward : -reward)
        await supabase.from('balance').update({ stars_banked: banked, star_transactions: transactions }).eq('kid_id', kidId)
        row = { ...balanceRow, stars_banked: banked, star_transactions: transactions }
      }

      const [challenges, stars] = await Promise.all([
        listChallenges(kidId),
        starsFor(kidId, chores, settings, row)
      ])
      return res.json({ challenges, stars })
    }

    // POST /api/workouts/complete — kid finished a workout break. Adds a pending
    // star entry a parent must approve, at most one per day.
    if (method === 'POST' && path === 'workouts/complete') {
      const [chores, balanceRow] = await Promise.all([checkAndResetChores(kidId, settings), getBalanceRow(kidId)])
      if (!balanceRow) return res.status(404).json({ error: 'No balance' })
      const today = getTodayKey()
      const transactions = balanceRow.star_transactions || []
      if (transactions.some(t => t.type === 'workout' && t.date === today)) {
        return res.json({ earned: false, stars: await starsFor(kidId, chores, settings, balanceRow) })
      }
      const updated = capList([...transactions, {
        id: `st${Date.now()}`, type: 'workout', status: 'pending', amount: STARS_PER_WORKOUT,
        title: 'Workout', emoji: '💪', date: today
      }])
      await supabase.from('balance').update({ star_transactions: updated }).eq('kid_id', kidId)
      return res.json({ earned: true, stars: await starsFor(kidId, chores, settings, { ...balanceRow, star_transactions: updated }) })
    }

    // POST /api/admin/workouts/:id/approve | decline — parent decides on a
    // pending workout. Approving banks its stars; declining removes it.
    if (method === 'POST' && slug[0] === 'admin' && slug[1] === 'workouts' && slug[2]
        && (slug[3] === 'approve' || slug[3] === 'decline')) {
      const [chores, balanceRow] = await Promise.all([checkAndResetChores(kidId, settings), getBalanceRow(kidId)])
      const transactions = balanceRow?.star_transactions || []
      const entry = transactions.find(t => t.id === slug[2] && t.type === 'workout' && t.status === 'pending')
      if (!entry) return res.status(404).json({ error: 'Already handled' })

      let banked = Number(balanceRow.stars_banked || 0)
      let updated
      if (slug[3] === 'approve') {
        banked += Number(entry.amount || 0)
        updated = transactions.map(t => (t === entry ? { ...t, status: 'approved' } : t))
      } else {
        updated = transactions.filter(t => t !== entry)
      }
      await supabase.from('balance').update({ stars_banked: banked, star_transactions: updated }).eq('kid_id', kidId)
      return res.json(await starsFor(kidId, chores, settings, { ...balanceRow, stars_banked: banked, star_transactions: updated }))
    }

    // POST /api/admin/rewards — rewards cost stars
    if (method === 'POST' && path === 'admin/rewards') {
      const { title, emoji, starCost } = req.body
      if (!title) return res.status(400).json({ error: 'Title required' })
      const stars = nonNegativeInt(starCost)
      if (stars === null) return res.status(400).json({ error: 'Invalid star cost' })
      await supabase.from('rewards').insert({
        id: `rw${Date.now()}`,
        kid_id: kidId,
        title,
        emoji: emoji || '🎁',
        price: 0,
        star_cost: stars
      })
      return res.json(await listRewards(kidId))
    }

    // PUT /api/admin/rewards/:id — edit in place
    if (method === 'PUT' && slug[0] === 'admin' && slug[1] === 'rewards' && slug[2]) {
      const updates = {}
      if (req.body.title !== undefined) {
        if (!req.body.title) return res.status(400).json({ error: 'Title required' })
        updates.title = req.body.title
      }
      if (req.body.emoji !== undefined) updates.emoji = req.body.emoji || '🎁'
      if (req.body.starCost !== undefined) {
        const stars = nonNegativeInt(req.body.starCost)
        if (stars === null) return res.status(400).json({ error: 'Invalid star cost' })
        updates.star_cost = stars
      }
      if (Object.keys(updates).length > 0) {
        await supabase.from('rewards').update(updates).eq('id', slug[2]).eq('kid_id', kidId)
      }
      return res.json(await listRewards(kidId))
    }

    // DELETE /api/admin/rewards/:id
    if (method === 'DELETE' && slug[0] === 'admin' && slug[1] === 'rewards' && slug[2]) {
      await supabase.from('rewards').delete().eq('id', slug[2]).eq('kid_id', kidId)
      return res.json(await listRewards(kidId))
    }

    // POST /api/rewards/:id/redeem — the kid spends stars. The balance is always
    // recomputed here; the client's number is never trusted. The reward stays
    // in the shop and can be earned again.
    if (method === 'POST' && slug[0] === 'rewards' && slug[2] === 'redeem') {
      const { data: reward } = await supabase.from('rewards').select('*').eq('id', slug[1]).eq('kid_id', kidId).single()
      if (!reward) return res.status(404).json({ error: 'Reward not found' })

      const cost = Math.round(Number(reward.star_cost))
      if (isNaN(cost) || cost <= 0) return res.status(400).json({ error: 'This reward has no star cost yet' })

      const chores = await checkAndResetChores(kidId, settings)
      const current = await starsFor(kidId, chores, settings)
      if (cost > current.balance) return res.status(400).json({ error: 'Not enough stars yet!' })

      const transactions = capList([...current.transactions, {
        id: `st${Date.now()}`,
        rewardId: reward.id,
        title: reward.title,
        emoji: reward.emoji,
        cost,
        date: getTodayKey()
      }])
      await supabase.from('balance')
        .update({ stars_spent: current.spent + cost, star_transactions: transactions })
        .eq('kid_id', kidId)

      return res.json(await starsFor(kidId, chores, settings))
    }

    res.status(404).json({ error: 'Not found' })

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
}
