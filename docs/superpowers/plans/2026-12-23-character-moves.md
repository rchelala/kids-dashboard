# Character Moves Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the dashboard character workout, silly and Bible-reading moves (on tap, on its own, and every morning), plus a parent-approved workout break.

**Architecture:** Character SVGs get named part groups (`part-*`) that CSS keyframes rotate around fixed pivots. A move registry (`moves.js`) lists the moves; `AvatarCharacter` picks which one to play, and `.move-{id}` classes animate it. Bible reading adds speech and thought bubbles. The workout break is a full-screen component that loops the same move classes at a large size. Waiting stars are kept as pending entries in the existing `balance.star_transactions` JSON.

**Tech Stack:** React 18, Vite, plain CSS, Vercel serverless (`api/handler.js`), Supabase.

Spec: `docs/superpowers/specs/2026-12-23-character-moves-design.md`

**Testing note:** The project has no test runner. Each task is verified with `npm run build` and the `?moves` demo page (Task 4) in a desktop browser, with a final check on the Pi.

---

### Task 1: Characters with movable parts

**Files:** Modify `src/components/avatars.jsx`

- [ ] Wrap each character's shapes in `<g className="part-figure">`, which contains `part-body`, `part-leg-l/r`, `part-arm-l/r`, `part-head` (plus `part-tail` on the cat). Draw order: legs → body → arms → head, with the tail behind the body.
- [ ] Put each group's pivot in an inline `style={{ transformOrigin: 'Xpx Ypx' }}` (viewBox units). `.avatar-svg g { transform-box: view-box }` goes in CSS.
- [ ] Add `<Props c={c} />` to every character: a book (`part-book`), a sleeping "Zzz" (`part-zzz`) and a sneeze puff (`part-puff`). All are hidden by default with `opacity: 0` and shown by move classes.
- [ ] Give the ghost arm nubs as `part-arm-l/r` and empty leg groups.
- [ ] `npm run build` passes. Each character looks the same as before when standing still.

### Task 2: Move registry

**Files:** Create `src/components/moves.js`

- [ ] Export `MOVES` (array of `{ id, label, kind, duration, repMs?, only? }`), `pickRandomMove(charType, lastId)`, `workoutMoves()` and `isActiveHours(date)` (5:30 AM–6:30 PM, moved here from `App.jsx`; `App.jsx` imports it).
- [ ] Workouts: jumping-jacks, push-ups, squats, crunches, high-knees, arm-circles, toe-touches, burpees. Silly: sneeze, cartwheel, flex, stretch-yawn, tail-chase (cat), reboot (robot), boo (ghost), spin-hop (mushroom). Reading: bible.
- [ ] `pickRandomMove` excludes `lastId` and moves whose `only` doesn't include the character, and counts `bible` twice.

### Task 3: Move animations (CSS)

**Files:** Modify `src/App.css` (avatar section)

- [ ] Write `@keyframes` for each move that target `.move-{id} .part-*`, using `transform` only (opacity only for the prop pieces). Each workout's keyframe length is its `repMs` with `infinite` iterations, so the workout break can reuse it. The character's own timer ends the move.
- [ ] Add `.avatar-sleep` (rotated, eyes-down figure with a static Zzz) with no animation.
- [ ] Remove the `filter: drop-shadow` on cheer and use a scale pop instead (follows the no-filter rule).

### Task 4: AvatarCharacter state machine, tap / auto / night, demo page

**Files:** Modify `src/components/AvatarCharacter.jsx`, `src/App.jsx`. Create `src/components/MovesDemo.jsx`

- [ ] Add `move` state (`{ id, startedAt }`) and a timer that clears it after `duration`.
- [ ] Tap handling: the first tap starts a 300 ms timer. A second tap inside it opens the picker; otherwise it plays a random move. Taps while a move is playing are ignored.
- [ ] Auto: a `setTimeout` at a random 8–12 min that reschedules itself. It plays a move only if `isActiveHours()`, there is no current move or state, and `Date.now() - lastTouchAt > 120000`. `lastTouchAt` is updated by a `pointerdown` listener on `window` (passive).
- [ ] Night: outside active hours with no other state, render `avatar-sleep`. A 60 s interval re-checks the hour.
- [ ] Morning Bible: a new prop `alarmDismissedAt` from App. When it changes and `localStorage.bibleRead_{kidId}` is not today, play `bible`. The first auto move of the day is also `bible` if it hasn't been read yet.
- [ ] `App.jsx`: set `alarmDismissedAt` state in `handleDismissAlarm`, pass it down, and render `<MovesDemo/>` instead of the dashboard when `location.search` includes `moves`. The demo shows all 4 characters with a button per move, plus Bible and Workout buttons.

### Task 5: Bible reading bubbles

**Files:** Create `src/components/BibleBubble.jsx`. Modify `AvatarCharacter.jsx`, `App.css`

- [ ] `BibleBubble({ verse, onDone })`: phase `'read'` then `'think'`. Duration = `min(16000, 6000 + 60 * text.length)`. Tapping advances. It's an opaque bubble at the bottom right, left of the character, max width 360 px, with a `bubble-long` class that shrinks the font when the text is over 140 characters.
- [ ] The character class is `move-bible-read` during phase 1 and `move-bible-think` during phase 2. The bible move ends when the bubble calls `onDone`, not on a timer.
- [ ] It closes if `alarmActive` turns on.

### Task 6: Workout API

**Files:** Modify `api/handler.js`, `api/_lib/helpers.js`

- [ ] In `helpers.js`, change `capList` so pending entries are never dropped (trim the oldest non-pending entries first).
- [ ] `POST workouts/complete` (kid): if there's no workout entry dated today, push `{ id, type: 'workout', status: 'pending', amount: 3, title: 'Workout', emoji: '💪', date }`. Return `{ earned, stars }`.
- [ ] `POST admin/workouts/:id/approve`: find the pending entry, set it to approved, add to `stars_banked`, return `starsFor(...)`.
- [ ] `POST admin/workouts/:id/decline`: remove the pending entry and return `starsFor(...)`.
- [ ] Check that the admin routes go through the same admin auth as `admin/stars/adjust`.

### Task 7: Workout break screen

**Files:** Create `src/components/WorkoutBreak.jsx`. Modify `AvatarCharacter.jsx`, `App.jsx`, `App.css`

- [ ] A 💪 button (`.workout-btn`) next to the character opens `WorkoutBreak({ charType, colors, onFinish, onClose })`.
- [ ] Routine: 5 shuffled `workoutMoves()` × 10 reps, with a 3 s "Get ready" between moves. Rep counter: `setInterval(repMs)` with a soft beep through the new `playTick()` in `sounds.js` (shared context). The big character uses the class `move-{id}`.
- [ ] When it finishes, call `onFinish()`. The App calls `/api/workouts/complete`, and the screen shows confetti plus "Go tell Dad…" or "This one's just for fun!". Auto-close after 20 s.
- [ ] Stop closes it with no API call. Opening the alarm closes the workout.

### Task 8: Parent approval UI

**Files:** Modify `src/components/AdminPanel.jsx`

- [ ] In the stars tab, above "Give or take stars": a "Waiting for approval" list of pending workout entries, each with Approve / Not this time buttons that call the endpoints and `patch({ stars })`.
- [ ] Star history: label a workout entry `workout`, show pending ones as "waiting", and don't count them as +.

### Task 9: Verify and wrap up

- [ ] `npm run build`, then click through the `?moves` demo in a browser and check every move on every character.
- [ ] Commit, then the parent checks on the Pi over VNC.
