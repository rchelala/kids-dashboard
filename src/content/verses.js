// Verse of the day. One per day, cycling through the list in verses.json, which
// the badge's feed (api/_lib/badge.js) reads too.
//
// Text is from the World English Bible (public domain). Where it writes God's
// name as "Yahweh", it's shown as "the LORD", as most Bibles do.
// `explain` is written for a 9-year-old: short, plain words, tied to everyday life.
// Add, remove or reword entries freely — the order doesn't matter.
import VERSES from './verses.json'

// Same verse all day; changes at local midnight.
export function verseForDate(date = new Date()) {
  const dayNumber = Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86400000)
  return VERSES[dayNumber % VERSES.length]
}
