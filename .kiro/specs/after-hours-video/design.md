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
│   │   ├── credits/page.tsx      films, Archive.org links, licences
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
      "mp4File": "Walkingshadows-NightOfTheLivingDeadSmallerFileSize234_512kb.mp4",
      "poster": "https://archive.org/services/img/Walkingshadows-NightOfTheLivingDeadSmallerFileSize234",
      "runtime": 96,
      "licence": "Public Domain",
      "sourceUrl": "https://archive.org/details/Walkingshadows-NightOfTheLivingDeadSmallerFileSize234"
    }
  ],
  "cursedTape": {
    "id": "cursed-tape",
    "title": "PLEASE BE KIND",
    "cursed": true,
    "src": null,
    "captions": "/media/cursed-tape.vtt",
    "durationSec": 40
  },
  "channel13": {
    "epoch": "2026-01-01",
    "rotation": ["night-of-the-living-dead", "carnival-of-souls", "house-on-haunted-hill", "white-zombie", "the-last-man-on-earth", "the-bat", "the-brain-that-wouldnt-die", "attack-of-the-giant-leeches"]
  }
}
```

Starter films (identifiers, MP4 files, runtimes and licences verified by the maintainer on Archive.org):

| id | Title | Year | archiveId | mp4File | Runtime | Licence |
|---|---|---|---|---|---|---|
| night-of-the-living-dead | Night of the Living Dead | 1968 | `Walkingshadows-NightOfTheLivingDeadSmallerFileSize234` | `Walkingshadows-NightOfTheLivingDeadSmallerFileSize234_512kb.mp4` | 96 | Public Domain |
| carnival-of-souls | Carnival of Souls | 1962 | `CarnivalOfSouls1962` | `Carnival_of_Souls.mp4` | 83 | CC BY 3.0 (as listed on Archive.org) |
| house-on-haunted-hill | House on Haunted Hill | 1959 | `HouseOnHauntedHill1959` | `House-On-Haunted-Hill_512kb.mp4` | 75 | CC BY 3.0 (as listed on Archive.org) |
| white-zombie | White Zombie | 1932 | `white_zombie` | `white_zombie_512kb.mp4` | 66 | Public Domain |
| the-last-man-on-earth | The Last Man on Earth | 1964 | `TheLastManOnEarth1964_201808` | `The Last Man on Earth (1964).mp4` | 87 | Public Domain Mark 1.0 |
| the-bat | The Bat | 1959 | `The_Bat_Vincent_Price` | `The_Bat_512kb.mp4` | 82 | Public Domain |
| the-brain-that-wouldnt-die | The Brain That Wouldn't Die | 1962 | `brain_that_wouldnt_die` | `brain_that_wouldnt_die_512kb.mp4` | 71 | Public Domain |
| attack-of-the-giant-leeches | Attack of the Giant Leeches | 1959 | `AttackOfTheGiantLeeches` | `AttackOfTheGiantLeeches_512kb.mp4` | 63 | Public Domain |

Nosferatu and The Cabinet of Dr. Caligari were dropped: the Nosferatu item is split into 5 files and has an added score, and the Caligari item has no licence information.

`licence` is the text shown on the Archive.org item and is displayed as-is on the Credits screen. `sourceUrl` must equal `https://archive.org/details/{archiveId}`. Two items are CC BY 3.0, which requires attribution; the Credits screen and README provide it.

`poster` uses Archive.org's thumbnail service (`/services/img/{id}`). The tape box is drawn in CSS, and the thumbnail is the cover art inside it.

The cursed tape `src: null` is the placeholder: `CursedTape.tsx` renders a procedural tape (static, a held frame with the member's name and the late title, timed text cards) driven by the VTT cues and a timer of `durationSec`. When real footage exists, set `src` to a small file in `/public/media` and the same captions play over it. `durationSec` must be under 45.

### Validation (`catalogue.ts`)

A hand-written validator (no new dependency) runs at module load, which happens at build time and in dev. It throws `Invalid catalogue: films[2].runtime must be an integer between 1 and 180` style errors. Rules: unique ids; required fields and types; `runtime` integer 1..180; cursed `durationSec` integer 1..44; `epoch` is `YYYY-MM-DD`; every rotation id exists in `films`; exactly one cursed tape and it is not in `films` or the rotation.

### localStorage

One key per concern, all prefixed `ahv:`, each value `{ "v": 1, ... }`:

| Key | Shape |
|---|---|
| `ahv:member` | `{ name, number, joinedAt: epochMs, lateHistory: LateRecord[] }` |
| `ahv:rental` | `{ rentalId, filmId, rentedAt: epochMs, dueAt: epochMs, lateRecorded: boolean, cursedWatched: boolean, cursedRewound: boolean }` or absent. `cursedRewound` was added later; a saved rental without it loads as `false`. |
| `ahv:demo-offset` | `{ offsetMs }` or absent |

`LateRecord = { rentalId, filmId, dueAt, detectedAt }`. "Tear up card" removes every key starting with `ahv:`. Corrupt or unknown-version values are discarded and treated as absent (the visitor lands at the counter rather than seeing a crash).

Times are stored as epoch milliseconds. Local-time interpretation happens only inside `time.ts`.

Loop positions for the sound beds live in `sessionStorage` under `ahv-audio-positions` (`{ ambience: seconds, ... }`), so they last for the tab's visit and are not part of the member's card.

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
export const STORE_DAY_CUTOFF_HOUR = 6;
export function storeDayKey(t: Ms): string;               // local date, minus 1 day if before 06:00
export function dueTime(rentedAt: Ms): Ms;                // 12:00 local on day after storeDayKey(rentedAt)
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

- **Store day.** `storeDayKey(t)` is `localDateKey(t)` when the local hour is 6 or later, otherwise the previous calendar date. Common DST changes happen between 00:00 and 04:00, inside the pre-cut-off window, so local 06:00 always exists and is unambiguous in the zones we test.
- **Due time.** `dueTime(t)` = `atLocalTime(addLocalDays(storeDayKey(t), 1), 12)`. A rental at 06:00 Thursday is due Friday 12:00 (30 hours). A rental at 23:59:59.999 Thursday and one at 05:59:59.999 Friday are both due Friday 12:00 (about 12 hours and 6 hours). A rental at 06:00 Friday is due Saturday 12:00. So `dueTime(t) − t` lies in (6 h, 30 h], adjusted by any DST shift in between.
- **Late.** `isLate = now > dueAt`, so 12:00:00.000 exactly is on time. Once true for some `now`, it is true for every later `now`.
- **Airing windows.** For night D with runtime r: premiere `[D 20:00, D 20:00 + r)`, repeat `[D 23:00, D 23:00 + r)`. With r ≤ 180 the two never overlap and the repeat always ends before D+1 20:00.
- **Channel status at `now`.** Check night `localDateKey(now)` and the night before (the previous night's repeat can still be running after midnight). If `now` is inside any of those windows, it is on air with `offsetMs = now - start`. Otherwise the next airing is the first start strictly after `now` among: today's premiere, today's repeat, tomorrow's premiere. `countdownMs = next.start - now`.
- **Nightly title.** `titleForNight(D) = rotation[mod(daysBetween(epoch, D), rotation.length)]`, using a non-negative modulo so dates before the epoch work.
- **Demo jump to a slot.** Lands at the start of the airing in that slot that is on air now (so it replays from the top), otherwise the next one. It never jumps a whole day ahead while that slot is airing, which would push a rental past its due time by accident.
- **Durations** (end of an airing, demo "+1 hour", "past due + 60 s") are absolute milliseconds. Only wall-clock anchors (12:00, 20:00, 23:00) use local calendar fields.

### Store clock

`StoreProvider` keeps `offsetMs` from localStorage and ticks once per second with `setInterval`, publishing `now = storeNow(Date.now(), offsetMs)` through context. Each tick it runs the late check (below). A `visibilitychange` listener forces a tick when the tab returns, since browsers throttle timers in background tabs.

## State transitions (`src/lib/state.ts`)

A pure reducer over `{ member, rental, offsetMs }`:

| Action | Precondition | Effect |
|---|---|---|
| `join(name, now, number)` | no member | create member, `joinedAt = now` |
| `rent(filmId, now, rentalId)` | member, shelves not locked, no rental | rental with `dueAt = dueTime(now)`, `lateRecorded = false` |
| `checkLate(now)` | rental, `isLate(dueAt, now)`, `!lateRecorded` | append LateRecord, set `lateRecorded = true` |
| `finishCursed()` | rental, `lateRecorded` | set `cursedWatched = true`, clear `cursedRewound` |
| `leaveCursed()` | rental, `lateRecorded`, not `cursedWatched` | set `cursedRewound = true` (the member left part-way; the tape rewinds) |
| `startCursed()` | rental, `cursedRewound` | clear `cursedRewound` (played again) |
| `return(now)` | rental, and either not cursed at `now` or `cursedWatched` | clear rental (late history stays) |
| `setOffset(ms)` | any | set offset |
| `tearUp()` | any | clear everything |

`checkLate` is idempotent because of `lateRecorded`. A rental is cursed when `lateRecorded || isLate(dueAt, now)`. The `isLate` part catches a tape that went late while the browser was closed (before `checkLate` has run). The `lateRecorded` part keeps it cursed if the demo clock is later reset to before the due time, so judges can't undo a late fee by moving the clock back. `return` checks the same condition at `now` and is rejected while a cursed tape is unwatched, which also covers a tape that turned late between the last tick and the click. Random values (member number, rental id) are generated by the caller with `crypto.getRandomValues` and passed in, keeping the reducer deterministic.

`shelvesLocked(state, now)` is true while a rental is cursed at `now` and not `cursedWatched`. `canRent(state, now)` then returns `shelves-locked` (before the usual `tape-out`), and `rent` is rejected. `tearUp` is never gated, so it is always a way out. `leaveCursed` only marks the rewind; it never changes `cursedWatched`, so leaving can't unlock anything. `StoreProvider.leaveCursed()` also writes the new state to localStorage synchronously, because it runs from `pagehide` while the page is unloading, when the usual save-after-render effect would not get a chance.

## UI

### Counter (first visit)
A dim counter under a single fluorescent tube. A clerk line ("Name for the card?"), one text field, one button. On submit the card slides out slowly (or appears without motion under reduced motion). Then the store greets the member by name.

### Member card
CSS-drawn laminated card: rounded corners, a faint plastic sheen, light scuffs (SVG noise), store logo, typed name, member number, "MEMBER SINCE" join date. With late history, a red rubber-stamp "LATE" mark and "LATE RETURNS: n". "Tear up card" opens a confirm dialog (focus trapped, Escape cancels) with the copy "This can't be undone. The store forgets you." Confirming clears storage.

### Store front
The page is the shelf, a detail panel for the selected box, and a sidebar with the member card, an "On loan" panel and "Tear up card". The "On loan" panel also has a "Return tape" button, so a tape can be returned at the counter as well as from the player. It uses the same `canReturn` gate: a cursed tape stays blocked with "You have to watch it first" until `finishCursed`.

Shelf rows of tape boxes (CSS 3D-ish spines, faded red/blue covers with the thumbnail, worn price sticker). Header sign in the condensed display face. Selecting a box opens its detail with "Rent" (or the reason renting is blocked). A rented box shows an empty slot with a handwritten-style due sticker: "DUE FRI 12:00, ALEX". A late rental shows the slot with the cursed tape's label.

**Desktop shelf (768px and wider).** A 4-column grid, so the 8 starter films fill two complete rows with no lone box on the last row. Each slot draws its own board (`.shelf-slot::after`, stretched by half the gap on each side), so every row reads as one continuous shelf whatever the film count. When a box is selected, `TapeDetail.reveal()` scrolls the detail panel into view with `scrollIntoView({ block: "nearest" })` only if it is off screen; the scroll is smooth, or instant under reduced motion.

**Box covers.** Archive.org thumbnails are arbitrary frames, so the cover image is not shown as a photo. The image area runs full-bleed between the top band and the title footer and prints the thumbnail as a duotone in the box colour, in plain CSS:
- the image is `grayscale(1) contrast(1.35)` and `multiply`-blended onto a light tint (`--cover` mixed 38% into paper `#f1e4c8`), which sets the highlights;
- an `::after` layer of the deep box colour with `mix-blend-mode: lighten` lifts the shadows to that colour;
- `.cover-wear` adds an SVG-noise grain, horizontal shelf scuffs and an inset edge shadow for VHS wear;
- the title sits on a gradient into `--cover-deep`, so it keeps at least 6:1 over any frame. With no image, the tint alone is the cover.

### Aisles and the 50-film catalogue
Each film entry adds `aisle` (`horror`, `scifi`, `thrillers`, `comedy` or `family`), `tagline` (at most 60 characters), `synopsis` (at most 260 characters, original copy) and an optional `staffPick` (`{ by, note }`). `AISLES` in `catalogue.ts` lists the signs in shelf order, with the label and the genre printed on the box band; "Staff picks" is built from the films that have a `staffPick`. `filmsInAisle(aisle)` returns an aisle in catalogue order.

The 42 new films were found with `scripts/discover-films.mjs`, run in GitHub Actions because the development sandbox can't reach Archive.org. For each candidate it searches Archive.org by title, reads the metadata of the best matches and keeps an item only if it has a public-domain or CC0 `licenseurl` and a single MP4 covering the whole film; a few picks were then changed by hand to avoid multi-gigabyte files, re-encodes tagged with rip groups, and an item whose licence field was a non-commercial CC licence. The script can be run again locally with `node scripts/discover-films.mjs`.

The shelf shows one aisle at a time. The hanging signs are a tab list (`role="tablist"`, roving `tabIndex`, arrows, Home and End); each tab's accessible name includes how many tapes it holds. The tab panel is the existing shelf: four per row on desktop, one swipe row on phones, with a board under each box (`.shelf-spot::after`). On Staff picks, a lined index card (`.shelf-talker`, Caveat) hangs from the shelf lip under each box and is the box's `aria-describedby`. On phones the signs scroll sideways in one row, and the page still fits 375×812 and 390×844.

### Mobile layout (under 768px)
The breakpoint is `MOBILE_QUERY = "(max-width: 767.98px)"`, matching Tailwind's `md`, read through `useMediaQuery`. The goal is one screen: at 375×812 and 390×844 the store page fits the viewport with no page scroll.
- **Shelf:** a single horizontal swipe row with `scroll-snap-type: x mandatory`. Each slot is `(100vw − 1rem − 2·gap) / 2.5` wide, so two and a half boxes show and the next one peeks in.
- **Back of the box:** tapping a box opens `TapeSheet`, a bottom sheet built on a native modal `<dialog>` (`showModal()`), which gives the focus trap, Escape and the inert backdrop for free. It shows title, year, runtime, licence, the due time a rental would get, and Rent (or the blocked reason), and fits without inner scrolling. It closes with the X button, Escape, or a downward drag of more than 90px on the handle. After opening, focus goes to the action button (`data-autofocus`) rather than the X. The page behind is locked from scrolling while the sheet is open.
- **Member card:** collapses to `MemberStrip`, a button showing name, number and a LATE count, with `aria-expanded`. Tapping it shows the full card and "Tear up card".
- **Rental bar:** while a tape is out, `RentalBar` is fixed to the bottom: "[title] · due Fri 12:00 · Play · Return". When the rental is cursed it shows "Late" and the same `canReturn` reason. It is hidden on `/tape`, where the player has its own controls. The demo-clock tag moves up (`bottom-24`) to clear it, and the sound toggle sits in the top-right corner of the header.

Panel and button styles (`.panel`, `.btn`) live in `@layer components`, so Tailwind utilities can override their padding for the compact mobile versions.

### VHS player (`/tape`)
A CRT frame with slight curvature, scanlines and colour bleed overlaid on a `<video>`. Monospace OSD shows PLAY ▶, PAUSE, REW ◀◀, FF ▶▶, STOP ■ and a timestamp, fading after 3 s. Controls are buttons with keyboard shortcuts (Space play/pause, ←/→ REW/FF 10 s, S stop). A "Return tape" button and a reminder: "Alex, this one's due back Friday at 12:00." When the rental is cursed, the component swaps to `CursedTape`.

### Cursed tape
Under 45 seconds (`durationSec`, 40 in the starter catalogue). It starts paused with a focused PLAY button so it never auto-plays at the member. Controls are PLAY/PAUSE only (button and Space); there is no seek, REW, FF or skip. Captions from the VTT render on screen in a solid-backed caption bar and are always on. When it reaches `durationSec`, the app dispatches `finishCursed()` and the "Return tape" button becomes enabled. Until then the button is disabled with the text "Alex, you have to watch it first."

Playback follows a pure step function in `src/lib/cursed.ts` (`stepPlayback` over `{ elapsed, playing, lookedAway }` with `play`, `pause`, `tick(seconds)`, `lookAway` and `rewind` events), so the rules are property-tested apart from React:
- Time only counts on `tick` while playing, and stops at the end. "Watch again" after the end starts from 0:00.
- **You can't look away.** `visibilitychange` to hidden and window `blur` send `lookAway`. If the tape was playing, it pauses and `lookedAway` is set; looking away while paused costs nothing. When the member comes back, the TV shows "You looked away, Alex." in an OSD chip (`.osd-notice`, solid 82% black backing) and the live region announces the same words on `visibilitychange` to visible or window `focus`. The message stays until Play.
- **Be kind. Rewind.** Progress lives only in component state. On unmount or `pagehide`, if `0 < elapsed < duration` and the tape isn't watched, the component calls `leaveCursed()` and also steps its own state with `rewind` (back to 0:00, stopped). The local reset matters because `cacheComponents` keeps a left page in a hidden React `<Activity>` and can show it again with its state, so the tape can't rely on remounting to start over. The next time the tape is opened it starts at 0:00 and the TV shows "Be kind. Rewind." until Play, which calls `startCursed()`.
- The note under the TV explains the current state ("You looked away... Press Play.", "Be kind. Rewind. You left before the end...", or "Don't look away. Watch it to the end") and is linked to the Play button with `aria-describedby`, so keyboard and screen reader users hear it on the focused control. Captions are hidden while an OSD notice is up, so the two never overlap.

**Shelves locked.** While `shelvesLocked`, the shelf shows a dashed amber banner above the boxes, "Finish your tape, Alex." with a "Watch it" link to `/tape`. Every box gets `.tape-box--locked` (greyscale and darkened, no hover lift) and `aria-describedby` pointing at the banner. Boxes can still be picked up to read the back, and the back's Rent button is `aria-disabled` with "Finish your tape, Alex. The shelves stay shut until you've watched it to the end." The same happens in the phone bottom sheet. "Tear up card" stays available in the sidebar and in the phone member strip.

MP4 resolution (`archive.ts`): if `mp4File` is set, use `https://archive.org/download/{archiveId}/{mp4File}`, with each path segment passed through `encodeURIComponent` (The Last Man on Earth's file name has spaces and brackets). If not, fetch `https://archive.org/metadata/{archiveId}` in the browser and pick the first `.mp4` (preferring the smallest "h.264" derivative). If that fails or the video errors, show `<iframe src="https://archive.org/embed/{archiveId}">` inside the same CRT frame, without custom controls.

### Channel 13 (`/channel-13`)
If the browser blocks playback with sound, a "Tune in" button appears over the picture; it is focused and starts the broadcast at the live position. When a broadcast's file is shorter than its listed runtime, the end shows static and "Please stand by". Below the TV, a "Tonight on Channel 13" listing shows the night's film with its premiere and repeat times. Under it, "Tomorrow on Channel 13" teases the next night's film: `titleForNight(addLocalDays(night, 1), …)` with its weekday, premiere and repeat times ("Fri 20:00 premiere · 23:00 repeat"), so there is always something to look forward to. "Tonight" is the night of the current or next airing, so after the repeat ends at 01:00 the listing has already moved on and "tomorrow" is the night after that.

The same CRT frame. On air: video seeked to `offsetMs`, no transport controls, OSD "CH 13 LIVE" and local time; it re-syncs if drift exceeds 5 s. Off air: `Static` plus "NEXT ON CH 13: CARNIVAL OF SOULS, 20:00" and an `HH:MM:SS` countdown. In embed fallback mode, a broadcast can't be seeked, so the embed starts at the beginning with a note "joined in progress at 00:42:10".

### Credits (`/credits`)
Styled like the end credits of a tape: centred monospace text on black, no motion. One entry per film (title, year, licence, a link to the Archive.org item page), then "Films stream from the Internet Archive" and "The cursed tape is original work made for After Hours Video." Rendered from the catalogue, so a store owner's own films are credited automatically. Viewable without a member card.

### The VCR at home
- **Power on.** `.crt-on` scales the screen from a bright line to the full picture over 700 ms on mount (player, cursed tape, Channel 13, empty deck).
- **No tape.** The empty deck shows the blue input screen (`.tv-blue`, "VIDEO 1") and `VcrPanel` in `empty` mode, whose clock blinks 12:00.
- **VCR panel.** `VcrPanel` sits under the CRT: a tape slot with the rental's handwritten label, and a green display with the mode and counter. It's `aria-hidden`; the deck buttons and OSD carry the same information.
- **Pre-roll.** Play at a position under one second starts the pre-roll before the video: 1.2 s of leader noise, the store's warning card (5 s, blue, original wording, no seal) and "After Hours Video presents [title], Feature presentation" (2.6 s), then `video.play()`. FF skips it; Pause and Stop cancel it. A `role="status"` line says "Playing the store's warning before [title]. FF skips it."
- **Picture search.** While playing, FF sets `playbackRate` to 6 and mutes; REW pauses the video and steps `currentTime` back 0.75 s every 125 ms until 0:00, where it stops. Moving noise bars (`.scan-bars--search`) cover the picture and the button shows `aria-pressed`. FF during REW switches to forward search; pressing the same button again or Play returns to normal play. While paused or stopped, FF and REW keep the 10-second skip (the arrow keys always skip).
- **Pause and screensaver.** Paused mid-film, the video jitters by 1.5 px with a still noise band. After 40 s without a deck action (`SCREENSAVER_MS`), the store's red AHV logo drifts around a black screen on two alternating animations, so it only rarely lands exactly in a corner. Any deck action clears it.
- **Reduced motion** stops every one of these animations through the global rule; the screensaver logo then rests in place.

### Answering machine
`machineMessages(state, now, titleOf)` in `src/lib/messages.ts` is pure. With a member and a rental it returns, oldest first, every message whose time has passed on the store clock: `confirm` at `rentedAt`, `morning` at due − 3 h (09:00 on the due day), `last-call` at due − 15 min (11:45), and, only while the rental is cursed, `late` at due + 1 ms and `late-again` at due + 30 min. A reminder that would fall before the rental time is dropped. Ids are `{rentalId}:{kind}`, so "heard" survives reloads.

`AnsweringMachine` sits on the player page under "On loan" (home, next to the VCR). Heard ids live in `ahv:machine` (`{ v: 1, heard: [...] }`, last 40 kept), read through `useSyncExternalStore` so the header and the machine agree; "Tear up card" removes the key with everything else. The red light blinks and the count shows while there are unplayed messages; "Play messages" reveals the transcripts (no audio) and marks every message heard. The header's Player link shows a blinking dot with "(n new messages)" for screen readers.

### Store identity
`src/app/favicon.ico` (16, 32 and 48 px), `icon.png` (512 px) and `apple-icon.png` (180 px) are an AHV cassette drawn in HTML with the store's fonts and screenshotted. `opengraph-image.png` and `twitter-image.png` (1200×630) show the sign under a tube, a shelf of tapes with one empty slot, and the "Due back by 12:00. Or else." sticker, with alt text files beside them. `metadataBase` uses the Vercel production URL. `not-found.tsx` shows a no-signal TV and "That tape isn't in our system".

### Sound (`SoundProvider.tsx`)
Off by default. The header has a `Sound: off / on` toggle button with `aria-pressed`. The preference is the `ahv:sound` key (`{ v: 1, on: true }`, absent when off), read through `useSyncExternalStore` so every tab agrees, and removed by "Tear up card". No `Audio` objects are created until sound is on, so a visitor who never turns it on downloads nothing.

- Beds (`loopEngine.ts`): the ambience, TV static and music box are looping `<audio>` elements managed by one `LoopEngine`. Each is created once per page load and reused, so pausing and playing again continues from the same point. Starting fades the volume from 0 to the bed's level, and stopping fades to 0 and then pauses, over 1.5 s (`FADE_MS`). The ramp is time-based (40 ms steps measured against `performance.now()`), so a throttled background tab still completes the fade-out in fewer steps. Positions are written to `sessionStorage` (`ahv-audio-positions`) on every fade-out, on `pagehide` and when sound is turned off, and restored on `loadedmetadata` when the element is next created, so a reload or full page load resumes where it was. Demo clock jumps and client-side page changes don't touch the elements at all. If the browser blocks `play()`, the bed is retried on the next click or key press.
- Ambience: `/media/audio/ambience.mp3` at 0.15, only on the shop floor. `Counter`, `CardIssued` and `StoreFront` call `useStoreAmbience()`; the player, Channel 13 and Credits don't, so the ambience fades out there. It also stays silent while a scene loop plays. One effect computes which beds are wanted (from those requests, the scene loop holds, the sound toggle and tab visibility through `useSyncExternalStore` on `visibilitychange`) and hands the result to the engine.
- Effects (one-shot, `play(effect)`): `tape-in.mp3` (0.6) on the first PLAY in the deck or cursed tape, `tape-out.mp3` (0.6) when a tape is returned, and `door-bell.mp3` (0.6) when the member steps inside. `play` reads the stored preference at call time rather than the render snapshot, because the door bell can fire from a mount effect before hydration has picked up the saved value.
- Door bell (`useDoorBell`): rings once per page load. `MemberGate` rings it on "Step inside" after joining (a click, so the browser allows it), and `StoreFront` rings it on mount for a returning member. On a fresh page load the browser usually blocks audio until the visitor interacts, so that call passes `retryWithinMs: 15000`: on `NotAllowedError` it plays on the first click or key press within 15 s, or not at all, so it never rings long after the visitor arrived. Client-side moves between store pages don't ring it again; "Tear up card" resets it.
- Scene loops (`useSoundLoop(loop, active)`): `tv-static.mp3` at 0.25 while Channel 13 is off air (static and countdown), and while a broadcast whose file ended early shows "Please stand by"; it stops as soon as the broadcast starts. `music-box.mp3` at 0.35 while the cursed tape is playing; it pauses with the tape. A loop's file is only requested the first time its scene is shown with sound on. Both fade like the ambience and fade out while the tab is hidden.
- Volume policy: the ambience is a faint room tone at 15%. The static and music box sit at 25 to 35% under the picture; the door bell and tape sounds play at 60%. Within those ranges each level is set against the measured loudness of the supplied file (see the comment in `SoundProvider.tsx`): the harsh static gets 0.25 and the music box, recorded about 15 dB quieter, 0.35.
- Failure is silent: an `error` event marks that file missing and it is never requested again in the session; rejected `play()` promises are swallowed.
- Files come from Pixabay (Pixabay Content License) and live in `/public/media/audio/`. Each one is credited by creator on `/credits` (an `AUDIO` list in the page) and in README.

### Fullscreen TV
The player (`VhsPlayer` and `CursedTape`) and Channel 13 have a "Fullscreen" button (it reads "Exit fullscreen" while active) and the F shortcut. Fullscreen fills the screen with the whole TV set: the CRT bezel, the scanline and vignette layer, the OSD, captions and the controls row. Nothing else from the page is shown.

- `useFullscreen(ref)` calls `requestFullscreen()` on the wrapper around the TV and its controls, so Escape exits natively and the browser's own exit gestures work.
- Where the Fullscreen API isn't available on that element (iPhone Safari only allows it on `<video>`), or the request is refused, it falls back to screen mode: the same wrapper is fixed over the viewport (z-index 65, above the rental bar, below the demo panel), page scrolling is locked, and Escape exits. Both modes add the `.tv-full` class, so the layout is the same.
- `.tv-full` centres a 4:3 TV sized as `min(100%, (100dvh − chrome) × 4/3)`, with the controls row under it at the same width. The OSD and captions use container units (`cqi`) in fullscreen, so they scale with the picture rather than the window.
- On short screens (max-height 500px, a phone on its side) the controls move to a column beside the TV, the bezel gets thinner and the shortcut hints are hidden, so the picture gets the full height.
- Focus stays on the button that was pressed; its name changes between "Fullscreen" and "Exit fullscreen". Leaving the page while in fullscreen exits it.
- The Archive.org embed fallback keeps the Fullscreen button (F still works), so the TV frame can fill the screen around the embed.

### Deck shortcuts
`useDeckKeys` listens on the window: Space play/pause, ← and → 10 seconds, S stop, F fullscreen (also on Channel 13 and the cursed tape, where it is the only other key). It ignores keys while typing, while a modal dialog is open, when any modifier is held (so Shift+Alt+D stays free), and Space on a focused button or link (the button already handles it). Transport symbols are SVG (`DeckGlyph`), because the OSD font has no ▶ ❚❚ ■ characters.

### Demo panel
Opened with the "For judges: demo clock" button, Shift+Alt+D or `?demo=1`; Esc, Close or the button again hides it. The button sits in a strip fixed at the bottom left of every page (`.judge-strip`, z-index 61: above the rental bar, below fullscreen screen mode and the panel itself), in amber OSD type on a near-black backing. Its accessible name is its visible text, with `aria-expanded` and `aria-controls` for the panel and `aria-keyshortcuts="Shift+Alt+D"`. On phones it moves up (`bottom-24`) while the rental bar is shown, so it never covers Play or Return. The "DEMO CLOCK 23:00:04" tag sits next to it while an offset is active. A small fixed panel in plain monospace: current store time, buttons "Jump to 20:00 premiere", "Jump to 23:00 repeat", "Jump past due time" (disabled with a reason if no tape is out), "+1 hour", "Back to real time". It only sets `offsetMs`. A "DEMO CLOCK 23:00:04" tag stays visible while an offset is active.

### Visual system
- Palette tokens in `globals.css` (Tailwind v4 `@theme`): `--color-void #0a0b0a`, `--color-tube #e6f5e8`, `--color-tube-dim #9fbfa6`, `--color-vhs-red #a8322d`, `--color-vhs-blue #2f4e7a`, `--color-crt-amber #ffb347`. Final values are checked for AA contrast in task 13.
- Fonts are self-hosted from `@fontsource` packages through `next/font/local` (Google Fonts is not reachable from every build environment): **Anton** (condensed signage), **VT323** (VHS OSD and body copy at 1.3rem), **Caveat** (handwritten sticker labels) and **Courier Prime** (the name typed on the member card). All are SIL Open Font License and credited on `/credits`.
- Effects are CSS overlays (repeating-linear-gradient scanlines, an SVG noise filter, a rare flicker keyframe) on a layer with `pointer-events: none`. Under `prefers-reduced-motion: reduce` the flicker and jitter animations are removed and `Static` draws one still frame.
- No emoji. The ▶ ◀◀ ■ glyphs are rendered from the monospace font as text with `aria-label`s.

## Accessibility

- All controls are native `<button>`, `<input>` and `<a>` elements with visible focus rings in tube green.
- Effects never sit under body text at an opacity that drops contrast below AA. Text panels get a solid backing.
- One polite `aria-live` region (`AnnouncerProvider`) speaks changes that happen while the page is open: the due reminder at 1 hour and 10 minutes before the due time, the late notice when a tape turns cursed, and the Channel 13 countdown on arrival, at 60, 30, 10, 5 and 1 minutes, and when the broadcast goes live. State already shown at page load isn't repeated; greetings are the page's `h1`. Smaller `role="status"` regions confirm rents, returns and demo jumps next to the control that caused them.
- When an action removes the control that had focus, focus moves somewhere sensible: the tape heading after renting, the "On loan" heading after a counter return, the "deck is empty" heading after a player return, `#main` after "Step inside", and back to the previous control when the demo panel closes.
- Button names match their visible text (WCAG 2.5.3); decorative parts of tape boxes are hidden from assistive tech.
- On-screen-display text sits on a 65% black backing (`.osd-chip`), so it keeps at least 6.8:1 even over white static.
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
| `rent` while a cursed tape is unwatched | Shelves locked: banner, dimmed boxes, Rent disabled with "Finish your tape"; reducer rejects (`shelves-locked`) |

## Testing strategy

Vitest + fast-check, `src/lib/time.test.ts` (plus `state.test.ts` for late-record idempotence, the cursed return gate and the shelf lock, `cursed.test.ts` for cursed tape playback, and `storage.test.ts` for the stored rewind flag). `npm test` runs `vitest --run`. `npm run test:tz` runs the suite once per zone: `UTC`, `America/New_York`, `Europe/London`, `Asia/Kolkata`, `Australia/Lord_Howe` (30-minute DST), `Pacific/Chatham` (UTC+12:45/+13:45).

### Generators
- `instant`: `fc.date` between 1990-01-01 and 2100-12-31, as ms.
- `edgeInstant`: a random local date (biased to month ends, Dec 31, Feb 28/29, and the zone's DST change dates found by scanning for offset changes) combined with a local time from {00:00:00.000, 23:59:59.999, 05:59:59.999, 06:00:00.000, 11:59:59.999, 12:00:00.000, 12:00:00.001, 19:59:59.999, 20:00:00.000, 22:59:59.999, 23:00:00.000, start + runtime − 1 ms, start + runtime}, plus a small random ms jitter.
- `runtime`: integer 1..180. `rotation`: non-empty array of ids. `epoch`: date key.

### Properties
1. **Due anchor.** For any rental instant t, `dueTime(t)` has local hours/minutes/seconds/ms 12:00:00.000 and `localDateKey(dueTime(t)) = addLocalDays(storeDayKey(t), 1)`.
2. **Due bounds.** `dueTime(t) > t`, and `dueTime(t) − t` lies in (6 h, 30 h], widened by the zone's DST shift on that interval.
3. **Midnight continuity.** For any day D, rentals at D 23:59:59.999 and D+1 00:00:00.000 have the same due time (both are store day D).
4. **Same-store-day constancy.** Any two rentals with the same `storeDayKey` have the same due time.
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
15. **Store-day cut-off.** For any local date D and local time τ: τ in [00:00, 06:00) on D+1 gives `dueTime = D+1 12:00`; τ in [06:00, 24:00) on D gives `dueTime = D+1 12:00`. At the cut-off edge, rentals at D 05:59:59.999 and D 06:00:00.000 have due times exactly one local calendar day apart, and rentals at D 23:59:59.999 and D+1 00:00:00.000 have the same due time.
16. **Late recorded once** (`state.test.ts`). Applying `checkLate` any number of times at any late instants yields exactly one LateRecord for a rental.
17. **Cursed return gate** (`state.test.ts`). For any action sequence, `return` succeeds on a cursed rental only after `finishCursed`; a rental stays cursed after `setOffset` moves the clock back before the due time.
18. **Shelf lock** (`state.test.ts`). For any action sequence and instant, `shelvesLocked` is true exactly when the rental is cursed at that instant and unwatched; then `canRent` is `shelves-locked` and `rent` is rejected. After `finishCursed` the lock lifts and renting waits for the return.
19. **Tear-up escape** (`state.test.ts`). From a locked state followed by any action sequence, `tearUp` then `join` always leaves the shelves unlocked and renting allowed.
20. **Rewind** (`state.test.ts`). `leaveCursed` marks an unwatched cursed rental rewound, is idempotent, and does nothing to on-time or watched tapes; `startCursed` and `finishCursed` clear it; any sequence of rewinds and restarts keeps the shelves locked and the return blocked.
21. **Watch time** (`cursed.test.ts`). For any event sequence, elapsed stays in [0, duration], only grows on a tick while playing (by at most that tick), and only goes back to 0 on "Watch again" after the end.
22. **Looking away** (`cursed.test.ts`). `lookAway` always leaves the tape paused at the same position; `lookedAway` is set only if it was playing, cleared only by `play`, and nothing counts while it is set. Looking away while paused returns the same state.
23. **No shortcut to the end** (`cursed.test.ts`). The tape only reaches the end once the ticks received while playing since the last restart or rewind add up to the full duration, and it stops there.
24. **Rewind on leaving** (`cursed.test.ts`). From any reachable state, `rewind` returns exactly `{ elapsed: 0, playing: false, lookedAway: false }` unless the tape is finished, in which case nothing changes.
25. **Messages left in order** (`messages.test.ts`). For any rental time and any instant, every message on the machine was left at or before that instant, they come oldest first, and no kind appears twice; moving the clock forward only adds messages.
26. **Late calls** (`messages.test.ts`). The late call is on the machine exactly when the tape is late at that instant; the reminder arrives at 09:00 and the last call at 11:45 on the due day.

## Scaffold approach

`create-next-app` refuses folders that contain files outside its small allow-list (such as `.kiro`), and its template ships its own `README.md` and `.gitignore`. So the scaffold is generated in a temp directory (`npx create-next-app@latest /tmp/ahv --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-git`) and only its config and `src/` files are copied in. `README.md`, `.gitignore` and `LICENSE` from the temp project are discarded. The existing `.gitignore` already covers `node_modules`, `.next` and `out`. After the copy, `git status` and `git diff --stat -- LICENSE README.md .gitignore .kiro/steering` must show no changes to protected files.

## Decisions (resolved open questions)

1. **Store-day cut-off at 06:00.** A rental between 00:00 and 05:59 belongs to tonight and is due at 12:00 the same calendar day.
2. **Cursed tape must be watched to the end** before it can be returned. It is under 45 seconds, keyboard operable, captioned, and has no seek.
3. **Returning at exactly 12:00:00.000 is on time**; any later instant is late.
