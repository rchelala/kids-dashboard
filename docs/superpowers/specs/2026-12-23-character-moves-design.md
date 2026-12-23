# Character Moves, Bible Reading & Workout Break — Design

Date: 2026-12-23
Status: Approved by parent, building

## Goal

Make Asher's dashboard character feel alive: it does workout moves and silly moves
(on tap and on its own), reads the verse of the day and "thinks" about what it means,
and can lead a short workout that earns stars once a parent approves them.

## Constraints

- Raspberry Pi 4, 7" 800x480 touchscreen. When the GPU/CPU budget is exceeded, touch
  input silently stops working. Rules that follow:
  - Animate only `transform` (and `opacity` on small elements). No `filter`,
    `backdrop-filter`, or animated `background`.
  - Every move is finite (3–6 s) and ends back at idle. Nothing animates at night.
  - Overlays and bubbles use solid backgrounds.
  - Sounds use the shared `AudioContext` in `src/utils/sounds.js`.
- No database schema changes (the parent would have to run SQL by hand).
- No test framework in the project; verification is a hidden demo page plus the Pi.

## 1. Characters with movable parts

Each SVG in `src/components/avatars.jsx` is rebuilt so its parts are separate `<g>`
groups with fixed class names, each rotating from a sensible pivot
(`transform-box: view-box` + `transform-origin` in viewBox units):

| Part class | Pivot |
|---|---|
| `part-body` | hips |
| `part-head` | neck |
| `part-arm-l`, `part-arm-r` | shoulders |
| `part-leg-l`, `part-leg-r` | hips |
| `part-tail` (cat) | tail base |
| `part-prop` | holds the book / Zzz / extras, hidden unless a move shows it |

Standing still, every character looks the same as it does today. The ghost has arm nubs
and no legs; moves that use legs still run on it, because the leg groups are empty.

The whole figure sits in a `part-figure` group so moves can tip it over (push-ups, crunches).

## 2. Move library

New module `src/components/moves.js` lists every move:

```js
{ id, label, kind: 'workout' | 'silly' | 'reading', duration (ms), only?: [charTypes] }
```

Each move is a CSS class `move-{id}` on the avatar wrapper, plus `@keyframes` that target
the part classes. Moves:

- **Workouts:** jumping-jacks, push-ups, squats, crunches, high-knees, arm-circles,
  toe-touches, burpees. Each one cycle loops a set number of times inside the duration.
  `repMs` (one rep) is part of each workout entry so the workout break can count reps.
- **Silly:** sneeze, cartwheel, flex, stretch-yawn, plus one per character:
  tail-chase (cat), reboot (robot), boo (ghost), spin-hop (mushroom).
- **Reading:** bible (see section 4).

## 3. Triggers and priority

`AvatarCharacter` decides what to show, highest priority first:

1. Alarm ringing → dodge (as today)
2. Workout break open → the character is shown in the workout screen instead
3. Chore cheer / all-done dance / login wave (as today)
4. A move in progress (tap, auto or Bible) runs to the end
5. Night (outside 5:30 AM–6:30 PM) → sleeping pose, static "Zzz", no animation
6. Idle bob / drift, or sad (as today)

Triggers:
- **Single tap:** random move (not the same as the last one). Single and double taps are
  told apart by waiting 300 ms. A tap during a move is ignored, so mashing doesn't
  restart it.
- **Double tap:** opens the character picker (as today).
- **Auto:** a timer fires at a random 8–12 minutes. It plays a random move only during
  active hours, with no move or cheer running, and with no touch anywhere on the screen
  for 2 minutes. Otherwise it waits for the next tick.
- **Morning Bible:** the first time an alarm is turned off each day, the character reads
  the verse. If no alarm has been turned off, the first auto move of the day is the
  reading. "Done today" is kept in `localStorage` (`bibleRead_{kidId}` = date key).
- Bible reading is also in the random pool (weighted like 2 moves).

## 4. Bible reading

- Pose: the character sits, `part-prop` shows a small open book held in both hands, and
  the head tilts down.
- Phase 1 (~10 s, scaled for longer verses: 6 s + 60 ms/char, capped at 16 s): a speech
  bubble beside the character shows today's verse and reference
  (`verseForDate` from `src/content/verses.js`).
- Phase 2 (~12 s, same scaling against `explain`): the book closes, a hand goes to the chin,
  the head tilts up, and a thought bubble shows "💡 What it means" plus `explain`.
- Tapping a bubble advances to the next phase, or closes it after phase 2.
- Bubbles are opaque, positioned to the left of the character, max width 360 px, and the
  text size steps down for long verses so it always fits above the bottom bar.
- The bubble is closed if the alarm starts.

## 5. Workout break

- A round 💪 button next to the character opens `WorkoutBreak` (full-screen, opaque).
- Routine: 5 different random workout moves (the ghost gets the same list; its legs just
  don't show). Each move: name, big character (about 3× size) doing it, counter
  "N of 10" that ticks every `repMs`, a soft beep per rep (shared AudioContext), and a
  3-second "Get ready: <next move>" between moves. Total about 2 minutes.
- Stop button at all times. Stopping doesn't earn anything.
- Finishing: celebration (existing confetti) and "Awesome job! Go tell Dad so he can
  approve your stars ⭐". If a workout is already waiting or approved today, it shows
  "This one's just for fun!" instead.
- Finishing calls `POST /api/workouts/complete`.

## 6. Parent approval

Stored in the existing `balance.star_transactions` list, so nothing in the schema changes:

```js
{ id, type: 'workout', status: 'pending' | 'approved', amount, title: 'Workout', emoji: '💪', date }
```

- `POST /api/workouts/complete` (kid): adds a pending entry if there is no workout entry
  (pending or approved) for today. Returns `{ earned: true|false, stars }`.
- `POST /api/admin/workouts/:id/approve`: sets status to approved and adds `amount`
  to `stars_banked`.
- `POST /api/admin/workouts/:id/decline`: removes the entry.
- `amount` is a fixed 3 stars (`STARS_PER_WORKOUT` in the API). A setting was dropped:
  settings live in their own database columns, so adding one would need a schema change.
  The parent can still give extra stars with the existing "adjust stars" tool.
- Star totals come from `stars_banked`, so pending entries never count. The star history
  shows a pending entry as "waiting for approval". `capList` keeps pending entries when
  it trims the list.
- Parent settings, stars section: a "Waiting for approval" list with Approve and
  "Not this time" buttons.

## 7. Verification

- Hidden demo: opening the dashboard with `?moves` shows every character with buttons for
  every move, the Bible reading and the workout screen.
- `npm run build` must pass.
- The parent tries the moves and the workout on the Pi over VNC and confirms touch still
  responds, including a tap right after a move.

## Build order

A. Parts, move library, tap and auto triggers, night sleep, Bible reading, demo page.
B. Workout break, API endpoints, parent approval UI.
