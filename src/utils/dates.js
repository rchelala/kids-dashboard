// YYYY-MM-DD in the device's own timezone. Don't use toISOString() for this:
// it's UTC, which in Arizona rolls over to tomorrow at 5pm.
export function localDateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isWeekend(date = new Date()) {
  const d = date.getDay()
  return d === 0 || d === 6
}
