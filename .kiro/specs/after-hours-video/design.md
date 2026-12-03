# Design: After Hours Video

## Overview

A static Next.js (App Router) app with no backend. All state lives in one localStorage namespace. Every rule that depends on time goes through `src/lib/time.ts`, which is pure and takes `now` as an argument. A single client-side store clock (real time plus a demo offset) feeds those functions, so tests, demo controls and the UI all use the same logic.

## Architecture

```
after-hours-video/
├── LICENSE, README.md, .gitignore, .kiro/   (untouched)
├── data/
│   └── catalogue.json            films, cursed tape, Channel 13 rotation
├── public/media/
│   └── cursed-tape.vtt           captions for the cursed tape (placeholder)
├── src/
│   ├── app/
│   │   ├── layout.tsx            fonts, <StoreProvider>, <DemoPanel>, effects layer
│   │   ├── page.tsx              store front (shelf) or counter
│   │   ├── tape/page.tsx         VHS player for the current rental
│   │   ├── channel-13/page.tsx   TV: broadcast or static + countdown
│   │   └── globals.css           Tailwind, palette tokens, scanline/noise CSS
│   ├── lib/
│   │   ├── time.ts               ALL time logic (pure)
│   │   ├── time.test.ts          fast-check properties
│   │   ├── catalogue.ts          load + validate catalogue.json, typed accessors
│   │   ├── storage.ts            localStorage read/write, versioned, namespaced
│   │   ├── state.ts              pure reducer: join, rent, return, recordLate, tearUp
│   │   └── archive.ts            resolve MP4 URL / embed URL for an identifier
│   └── components/
│       ├── StoreProvider.tsx     state + store clock context, 1 s tick
│       ├── Counter.tsx           name form
│       ├── MemberCard.tsx        laminated card, late stamp, tear-up
│       ├── Shelf.tsx / TapeBox.tsx
│       ├── VhsPlayer.tsx         <video> + custom VHS controls + OSD
│       ├── CursedTape.tsx        placeholder cursed playback with captions
│       ├── Channel13.tsx         broadcast / static / countdown
│       ├── Static.tsx            canvas noise, still frame on reduced motion
│       └── DemoPanel.tsx         hidden time controls
└── vitest.config.ts, package.json, tsconfig.json, next.config.ts, postcss.config.mjs, eslint.config.mjs
```

Everything that reads localStorage or the clock is a client component. Pages render a neutral "tracking..." frame until mounted, to avoid hydration mismatches between server render and stored state.

## Data model

### catalogue.json

```json
{
  "version": 1,
  "films": [
    {
      "id": "night-of-the-living-dead",
      "title": "Night of the Living Dead",
      "year": 1968,
      "archiveId": "Walkingshadows-NightOfTheLivingDeadSmallerFileSize234",
      "mp4File": null,
      "poster": "https://archive.org/services/img/Walkingshadows-NightOfTheLivingDeadSmallerFileSize234",
      "runtime": 96
    }
  ],
  "cursedTape": {
    "id": "cursed-tape",
    "title": "PLEASE BE KIND",
    "cursed": true,
    "src": null,
    "captions": "/media/cursed-tape.vtt",
    "runtime": 1
  },
  "channel13": {
    "epoch": "2026-01-01",
    "rotation": ["night-of-the-living-dead", "nosferatu", "carnival-of-souls", "house-on-haunted-hill", "cabinet-of-dr-caligari"]
  }
}
```

Starter films (identifiers found via Archive.org search; MP4 file names and exact runtimes are confirmed in task 2):

| id | Title | Year | archiveId | Runtime (min, approx.) |
|---|---|---|---|---|
| night-of-the-living-dead | Night of the Living Dead | 1968 | `Walkingshadows-NightOfTheLivingDeadSmallerFileSize234` | 96 |
| nosferatu | Nosferatu | 1922 | `Nosferatu_DVD_quality` | 94 |
| carnival-of-souls | Carnival of Souls | 1962 | `CarnivalOfSouls1962` | 78 |
| house-on-haunted-hill | House on Haunted Hill | 1959 | `HouseOnHauntedHill1959` | 75 |
| cabinet-of-dr-caligari | The Cabinet of Dr. Caligari | 1920 | `the-cabinet-of-dr-caligari-1920` | 76 |

Silent films on Archive.org often carry a later music score that may have its own copyright. Task 2 checks each item's licence notes and swaps in another upload of the same film if needed.

`poster` uses Archive.org's thumbnail service (`/services/img/{id}`). The tape box is drawn in CSS, and the thumbnail is the cover art inside it.

The cursed tape `src: null` is the placeholder: `CursedTape.tsx` renders a procedural tape (static, a held frame with the member's name and the late title, timed text cards) driven by the VTT cues. When real footage exists, set `src` to a small file in `/public/media` and the same captions play over it.

### Validation (`catalogue.ts`)

A hand-written validator (no new dependency) runs at module load, which happens at build time and in dev. It throws `Invalid catalogue: films[2].runtime must be an integer between 1 and 180` style errors. Rules: unique ids; required fields and types; `runtime` integer 1..180; `epoch` is `YYYY-MM-DD`; every rotation id exists in `films`; exactly one cursed tape and it is not in `films` or the rotation.

### localStorage

One key per concern, all prefixed `ahv:`, each value `{ "v": 1, ... }`:

| Key | Shape |
|---|---|
| `ahv:member` | `{ name, number, joinedAt: epochMs, lateHistory: LateRecord[] }` |
| `ahv:rental` | `{ rentalId, filmId, rentedAt: epochMs, dueAt: epochMs, lateRecorded: boolean }` or absent |
| `ahv:demo-offset` | `{ offsetMs }` or absent |

`LateRecord = { rentalId, filmId, dueAt, detectedAt }`. "Tear up card" removes every key starting with `ahv:`. Corrupt or unknown-version values are discarded and treated as absent (the visitor lands at the counter rather than seeing a crash).

Times are stored as epoch milliseconds. Local-time interpretation happens only inside `time.ts`.

## Time logic (`src/lib/time.ts`)

All functions are pure. "Local" means the JavaScript runtime's time zone, using `Date` local getters/setters (`setDate`, `setHours`). Calendar arithmetic is done on local fields, never by adding 24 hours, so daylight-saving changes do not shift 12:00, 20:00 or 23:00.

```ts
export type Ms = number;

// Store clock
export function storeNow(realNow: Ms, offsetMs: Ms): Ms;

// Calendar helpers
export function localDateKey(t: Ms): string;              // "YYYY-MM-DD"
export function atLocalTime(dateKey: string, h: number, m?: number): Ms;
export function addLocalDays(dateKey: string, n: number): string;
export function daysBetween(fromKey: string, toKey: string): number; // calendar days, DST-safe

// Rentals
export function dueTime(rentedAt: Ms): Ms;                // 12:00 local on day after rentedAt
export function isLate(dueAt: Ms, now: Ms): boolean;      // now > dueAt
export function timeUntilDue(dueAt: Ms, now: Ms): Ms;     // max(0, dueAt - now)

// Channel 13
export const PREMIERE_HOUR = 20;
export const REPEAT_HOUR = 23;
export type Slot = "premiere" | "repeat";
export interface Airing { night: string; slot: Slot; start: Ms; end: Ms; }
export function titleForNight(night: string, epoch: string, rotation: string[]): string;
export function airingsForNight(night: string, runtimeMin: number): [Airing, Airing];
export type ChannelStatus =
  | { kind: "on-air"; airing: Airing; filmId: string; offsetMs: Ms }
  | { kind: "off-air"; next: Airing; filmId: string; countdownMs: Ms };
export function channelStatus(now: Ms, schedule: Schedule, runtimeOf: (id: string) => number): ChannelStatus;

// Demo jumps (return a new offset, never mutate state)
export function offsetToNextAiring(realNow: Ms, offsetMs: Ms, slot: Slot, schedule, runtimeOf): Ms;
export function offsetPastDue(realNow: Ms, dueAt: Ms): Ms;  // lands at dueAt + 60 s
export function offsetPlusHours(offsetMs: Ms, hours: number): Ms;
```

### Rules

- **Due time.** `dueTime(t)` = `atLocalTime(addLocalDays(localDateKey(t), 1), 12)`. A rental at 23:59:59.999 Thursday is due Friday 12:00 (about 12 hours). A rental at 00:00:00.000 Friday is due Saturday 12:00 (36 hours). This is the literal reading of "12:00 the next day"; see Open questions.
- **Late.** `isLate = now > dueAt`. Once true for some `now`, it is true for every later `now`.
- **Airing windows.** For night D with runtime r: premiere `[D 20:00, D 20:00 + r)`, repeat `[D 23:00, D 23:00 + r)`. With r ≤ 180 the two never overlap and the repeat always ends before D+1 20:00.
- **Channel status at `now`.** Check night `localDateKey(now)` and the night before (the previous night's repeat can still be running after midnight). If `now` is inside any of those windows, it is on air with `offsetMs = now - start`. Otherwise the next airing is the first start strictly after `now` among: today's premiere, today's repeat, tomorrow's premiere. `countdownMs = next.start - now`.
- **Nightly title.** `titleForNight(D) = rotation[mod(daysBetween(epoch, D), rotation.length)]`, using a non-negative modulo so dates before the epoch work.
- **Durations** (end of an airing, demo "+1 hour", "past due + 60 s") are absolute milliseconds. Only wall-clock anchors (12:00, 20:00, 23:00) use local calendar fields.

### Store clock

`StoreProvider` keeps `offsetMs` from localStorage and ticks once per second with `setInterval`, publishing `now = storeNow(Date.now(), offsetMs)` through context. Each tick it runs the late check (below). A `visibilitychange` listener forces a tick when the tab returns, since browsers throttle timers in background tabs.

## State transitions (`src/lib/state.ts`)

A pure reducer over `{ member, rental, offsetMs }`:

| Action | Precondition | Effect |
|---|---|---|
| `join(name, now, number)` | no member | create member, `joinedAt = now` |
| `rent(filmId, now, rentalId)` | member, no rental | rental with `dueAt = dueTime(now)`, `lateRecorded = false` |
| `checkLate(now)` | rental, `isLate(dueAt, now)`, `!lateRecorded` | append LateRecord, set `lateRecorded = true` |
| `return()` | rental | clear rental (late history stays) |
| `setOffset(ms)` | any | set offset |
| `tearUp()` | any | clear everything |

`checkLate` is idempotent because of `lateRecorded`. Whether a rental shows the cursed tape is derived (`isLate(dueAt, now)`), not stored, so it also covers going late while the browser was closed. Random values (member number, rental id) are generated by the caller with `crypto.getRandomValues` and passed in, keeping the reducer deterministic.

## UI

### Counter (first visit)
A dim counter under a single fluorescent tube. A clerk line ("Name for the card?"), one text field, one button. On submit the card slides out slowly (or appears without motion under reduced motion). Then the store greets the member by name.

### Member card
CSS-drawn laminated card: rounded corners, a faint plastic sheen, light scuffs (SVG noise), store logo, typed name, member number, "MEMBER SINCE" join date. With late history, a red rubber-stamp "LATE" mark and "LATE RETURNS: n". "Tear up card" opens a confirm dialog (focus trapped, Escape cancels) with the copy "This can't be undone. The store forgets you." Confirming clears storage.

### Store front
Shelf rows of tape boxes (CSS 3D-ish spines, faded red/blue covers with the thumbnail, worn price sticker). Header sign in the condensed display face. Selecting a box opens its detail with "Rent" (or the reason renting is blocked). A rented box shows an empty slot with a handwritten-style due sticker: "DUE FRI 12:00, ALEX". A late rental shows the slot with the cursed tape's label.

### VHS player (`/tape`)
A CRT frame with slight curvature, scanlines and colour bleed overlaid on a `<video>`. Monospace OSD shows PLAY ▶, PAUSE, REW ◀◀, FF ▶▶, STOP ■ and a timestamp, fading after 3 s. Controls are buttons with keyboard shortcuts (Space play/pause, ←/→ REW/FF 10 s, S stop). A "Return tape" button and a reminder: "Alex, this one's due back Friday at 12:00." When late, the component swaps to `CursedTape`.

MP4 resolution (`archive.ts`): if `mp4File` is set, use `https://archive.org/download/{archiveId}/{mp4File}`. If not, fetch `https://archive.org/metadata/{archiveId}` in the browser and pick the first `.mp4` (preferring the smallest "h.264" derivative). If that fails or the video errors, show `<iframe src="https://archive.org/embed/{archiveId}">` inside the same CRT frame, without custom controls.

### Channel 13 (`/channel-13`)
The same CRT frame. On air: video seeked to `offsetMs`, no transport controls, OSD "CH 13 LIVE" and local time; it re-syncs if drift exceeds 5 s. Off air: `Static` plus "NEXT ON CH 13: CARNIVAL OF SOULS, 20:00" and an `HH:MM:SS` countdown. In embed fallback mode, a broadcast can't be seeked, so the embed starts at the beginning with a note "joined in progress at 00:42:10".

### Demo panel
Opened with Shift+Alt+D or `?demo=1`. A small fixed panel in plain monospace: current store time, buttons "Jump to 20:00 premiere", "Jump to 23:00 repeat", "Jump past due time" (disabled with a reason if no tape is out), "+1 hour", "Back to real time". It only sets `offsetMs`. A "DEMO CLOCK 23:00:04" tag stays visible while an offset is active.

### Visual system
- Palette tokens in `globals.css` (Tailwind v4 `@theme`): `--color-void #0a0b0a`, `--color-tube #e6f5e8`, `--color-tube-dim #9fbfa6`, `--color-vhs-red #a8322d`, `--color-vhs-blue #2f4e7a`, `--color-crt-amber #ffb347`. Final values are checked for AA contrast in task 13.
- Fonts via `next/font/google`: **Anton** (condensed signage) and **VT323** (VHS OSD). Body copy uses VT323 at a size that stays readable, or a system monospace fallback.
- Effects are CSS overlays (repeating-linear-gradient scanlines, an SVG noise filter, a rare flicker keyframe) on a layer with `pointer-events: none`. Under `prefers-reduced-motion: reduce` the flicker and jitter animations are removed and `Static` draws one still frame.
- No emoji. The ▶ ◀◀ ■ glyphs are rendered from the monospace font as text with `aria-label`s.

## Accessibility

- All controls are native `<button>`, `<input>` and `<a>` elements with visible focus rings in tube green.
- Effects never sit under body text at an opacity that drops contrast below AA. Text panels get a solid backing.
- One polite `aria-live` region announces greetings, the due-time reminder, late notices and the countdown (minute granularity).
- `CursedTape` renders VTT captions on screen by default, and also exposes them via `<track kind="captions">` once real footage exists.

## Error handling

| Case | Behaviour |
|---|---|
| Invalid catalogue | Build/dev fails with a field-level message |
| localStorage unavailable (private mode quotas) | App runs in memory and shows a small "Your card won't be kept" notice |
| Corrupt stored value | Discard that key, continue |
| Archive.org metadata fetch fails | Embed fallback |
| Video stalls | OSD shows "TRACKING..." until playback resumes |
| `rent` when a tape is out | Button disabled with reason; reducer also rejects |

## Testing strategy

Vitest + fast-check, `src/lib/time.test.ts` (plus a small `state.test.ts` for reducer idempotence). `npm test` runs `vitest --run`. `npm run test:tz` runs the suite once per zone: `UTC`, `America/New_York`, `Europe/London`, `Asia/Kolkata`, `Australia/Lord_Howe` (30-minute DST), `Pacific/Chatham` (UTC+12:45/+13:45).

### Generators
- `instant`: `fc.date` between 1990-01-01 and 2100-12-31, as ms.
- `edgeInstant`: a random local date (biased to month ends, Dec 31, Feb 28/29, and the zone's DST change dates found by scanning for offset changes) combined with a local time from {00:00:00.000, 23:59:59.999, 11:59:59.999, 12:00:00.000, 12:00:00.001, 19:59:59.999, 20:00:00.000, 22:59:59.999, 23:00:00.000, start + runtime − 1 ms, start + runtime}, plus a small random ms jitter.
- `runtime`: integer 1..180. `rotation`: non-empty array of ids. `epoch`: date key.

### Properties
1. **Due anchor.** For any rental instant t, `dueTime(t)` has local hours/minutes/seconds/ms 12:00:00.000 and `localDateKey(dueTime(t)) = addLocalDays(localDateKey(t), 1)`.
2. **Due bounds.** `dueTime(t) > t`, and `dueTime(t) − t` lies in (12 h, 36 h], widened by the zone's DST shift on that interval.
3. **Midnight split.** For any day D, rentals at D 23:59:59.999 and D+1 00:00:00.000 have due times exactly one local calendar day apart.
4. **Same-day constancy.** Any two rentals on the same local date have the same due time.
5. **Late boundary.** `isLate(due, due) = false`, `isLate(due, due + 1) = true`, `isLate(due, due − 1) = false`.
6. **Late monotonic.** If `isLate(due, a)` and `b ≥ a` then `isLate(due, b)`.
7. **Window exclusivity.** For any now, schedule and runtimes, `channelStatus` is on air iff now lies in exactly one airing window from the current or previous night. It is never in two.
8. **Airing anchors.** Every airing from `airingsForNight` starts at local 20:00:00.000 or 23:00:00.000 on its night and lasts exactly runtime minutes.
9. **After-midnight repeat.** For now in `[D+1 00:00, D 23:00 + r)` (when r > 60), status is on air, slot repeat, night D, film `titleForNight(D)`.
10. **Offset in range.** On air implies `0 ≤ offsetMs < runtime·60000` and `airing.start + offsetMs = now`.
11. **Next airing.** Off air implies `next.start > now`, `countdownMs = next.start − now`, and no airing of the current, previous or next night starts in `(now, next.start)`.
12. **Window edges.** At `start − 1 ms` off air with countdown 1; at `start` on air with offset 0; at `start + r·60000 − 1` on air; at `start + r·60000` off air.
13. **Rotation.** `titleForNight(addLocalDays(D, len)) = titleForNight(D)`; the result is always a member of rotation; dates before the epoch work.
14. **Demo jumps.** `storeNow(real, offsetToNextAiring(real, o, slot, …))` is on air in that slot with offset under 5 s; `isLate(due, storeNow(real, offsetPastDue(real, due)))` is true.
15. **Late recorded once** (`state.test.ts`). Applying `checkLate` any number of times at any late instants yields exactly one LateRecord for a rental.

## Scaffold approach

`create-next-app` refuses folders that contain files outside its small allow-list (such as `.kiro`), and its template ships its own `README.md` and `.gitignore`. So the scaffold is generated in a temp directory (`npx create-next-app@latest /tmp/ahv --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-git`) and only its config and `src/` files are copied in. `README.md`, `.gitignore` and `LICENSE` from the temp project are discarded. The existing `.gitignore` already covers `node_modules`, `.next` and `out`. After the copy, `git status` and `git diff --stat -- LICENSE README.md .gitignore .kiro/steering` must show no changes to protected files.

## Open questions

1. **Rentals after midnight.** The literal rule makes a 00:30 rental due 35.5 hours later. If the store "day" should end at a cut-off (for example 06:00, so a 00:30 rental is due 11.5 hours later), only `dueTime` and properties 1 to 4 change.
2. **Returning the cursed tape.** This design lets the member return it at any time. An alternative is to require watching the cursed tape to the end before it can be returned.
3. **Late at exactly 12:00.** This design treats 12:00:00.000 as on time and anything after as late.
