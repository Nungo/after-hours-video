# Implementation Plan: After Hours Video

Each task lists the requirements it covers. Tasks are ordered so the time logic and its tests exist before any UI depends on them.

- [x] 1. Scaffold Next.js without touching protected files
  - Generate the app in `/tmp/ahv` with `create-next-app` (App Router, TypeScript, Tailwind, ESLint, `src/`, `@/*` alias, npm, no git).
  - Copy `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `next-env.d.ts` (if present), `public/` and `src/` into the repo. Do not copy `README.md`, `.gitignore` or `LICENSE`.
  - Add dev dependencies `vitest` and `fast-check`; add scripts `test` (`vitest --run`) and `test:tz` (runs `vitest --run` under each zone listed in Requirement 9.4).
  - Add `vitest.config.ts` with the `@/` alias.
  - Verify: `git diff --stat -- LICENSE README.md .gitignore .kiro/steering` is empty; `.kiro` is not in `.gitignore`; `npm run build` passes.
  - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [x] 2. Starter catalogue and cursed tape placeholder
  - Create `data/catalogue.json` with the 5 films, cursed tape (`durationSec` 40) and Channel 13 rotation from design.md.
  - For each Archive.org identifier, open `https://archive.org/metadata/{id}` (from a browser or a machine with access; the build sandbox could not reach archive.org) to confirm it exists, record the MP4 file name in `mp4File`, set the exact runtime, and check the item's licence notes, including any added score on silent films. Replace an identifier with another upload of the same film if it fails.
  - [x] 2.1 Archive.org items verified by the maintainer from outside the sandbox. Nosferatu and Caligari replaced by White Zombie and The Last Man on Earth; `mp4File` and runtimes filled in; rotation updated.
  - [x] 2.2 Add `licence` and `sourceUrl` to every film, validate them, add the Credits screen at `/credits` and a Credits section in README.md.
    - _Requirements: 7.2, 11.1, 11.2, 11.3, 11.4_
  - Create `public/media/cursed-tape.vtt` with placeholder caption cues (a few short lines that use `{name}` and `{title}` tokens filled in at runtime).
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 3.9_

- [x] 3. Catalogue loader and validator
  - Implement `src/lib/catalogue.ts`: types, validator with field-level error messages, accessors `films()`, `filmById()`, `cursedTape()`, `schedule()`, `runtimeOf()`.
  - Enforce runtime 1..180, unique ids, rotation ids exist, cursed tape excluded from shelf and rotation.
  - _Requirements: 2.1, 2.2, 2.6, 4.1, 4.9_

- [x] 4. Time module
  - Implement `src/lib/time.ts` exactly as specified in design.md: store clock, calendar helpers, `storeDayKey` (06:00 cut-off), `dueTime`, `isLate`, `timeUntilDue`, `titleForNight`, `airingsForNight`, `channelStatus`, and the demo offset helpers.
  - Use local calendar fields for 12:00, 20:00 and 23:00 anchors; use absolute ms for durations.
  - _Requirements: 3.3, 4.2, 4.3, 4.5, 4.6, 5.1, 5.4, 6.2, 9.1_

- [x] 5. Property-based tests for time logic
  - Write `src/lib/time.test.ts` with the generators and properties 1 to 15 from design.md (due anchor, due bounds, midnight continuity, same-store-day constancy, store-day cut-off, late boundary and monotonicity, window exclusivity, airing anchors, after-midnight repeat, offset range, next airing, window edges, rotation, demo jumps).
  - Include DST-transition, month-end, year-end and leap-day dates in the edge generator.
  - Run `npm test` and `npm run test:tz`; all zones must pass.
  - _Requirements: 9.2, 9.3, 9.4_

- [x] 6. Storage and state reducer
  - Implement `src/lib/storage.ts` (namespaced `ahv:` keys, versioned values, corrupt-value discard, in-memory fallback when localStorage is unavailable, `clearAll`).
  - Implement `src/lib/state.ts` reducer: `join`, `rent`, `checkLate`, `finishCursed`, `return`, `setOffset`, `tearUp`, with the preconditions in design.md.
  - Write `src/lib/state.test.ts` with properties 16 (late recorded once) and 17 (cursed return gate) and the one-tape-at-a-time rule.
  - _Requirements: 1.3, 1.4, 1.7, 1.8, 3.1, 3.2, 3.6, 5.2, 5.3, 5.7, 5.8, 5.9, 6.3, 6.5_

- [x] 7. StoreProvider and store clock
  - Client context holding state, `offsetMs` and `now`; 1 s tick; `visibilitychange` re-tick; runs `checkLate` each tick; persists on change.
  - Mount gate that renders a neutral frame until client state is loaded.
  - _Requirements: 1.7, 5.2, 5.4, 6.4_

- [x] 8. Visual system and effects layer
  - Palette tokens and fonts (Anton, VT323) in `layout.tsx` and `globals.css`.
  - Scanline, noise and rare-flicker overlay; `Static` canvas component with a still frame under `prefers-reduced-motion`.
  - _Requirements: 2.4, 10.2, 10.3_

- [x] 9. Counter and member card
  - `Counter` name form with trimming, 1 to 24 character validation and inline error.
  - `MemberCard` laminated card with name, number, join date, late stamp and count.
  - "Tear up card" with a focus-trapped confirmation dialog that calls `clearAll` and returns to the counter.
  - Greetings use the member's name, and change once there is late history.
  - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 1.9, 5.5_

- [x] 10. Store front
  - `Shelf` and `TapeBox` rendering rentable films; keyboard navigation and focus states.
  - Rent action with blocked-state reason; rented slot with due sticker in local time and the member's name; late slot shows the cursed label.
  - _Requirements: 2.1, 2.2, 2.3, 2.5, 3.1, 3.2, 5.2_

- [x] 10.1 Sound
  - `SoundProvider` with off-by-default toggle in the header, `ahv:sound` preference, ambience loop held while video plays, tape-in and tape-out effects, silent on missing files. Audio credits on `/credits` and in README.
  - Player and Channel 13 pages show the counter first for visitors without a card.
  - _Requirements: 1.1, 12.1 to 12.7_

- [x] 11. VHS player and cursed tape
  - `archive.ts`: MP4 URL from `mp4File`, else metadata lookup, else embed URL.
  - `VhsPlayer` with CRT frame, OSD, PLAY/PAUSE/REW/FF/STOP buttons and shortcuts, "TRACKING..." on stall, due reminder by name, "Return tape".
  - `CursedTape` placeholder playback (under 45 s) with always-on captions from the VTT and PLAY/PAUSE only, shown whenever the rental is cursed; progress counts only while playing and visible; `finishCursed` at the end unlocks "Return tape"; returning keeps late history.
  - _Requirements: 3.4, 3.5, 3.6, 3.7, 3.8, 5.2, 5.6, 5.7, 5.8, 5.9, 5.10_

- [x] 12. Channel 13
  - `Channel13` using `channelStatus`: live playback seeked to the offset with drift re-sync and no transport controls; static and countdown with title and slot when off air; automatic switch at zero; embed fallback note.
  - OSD with "CH 13", "LIVE" and local time.
  - _Requirements: 4.4, 4.5, 4.6, 4.7, 4.8_

- [x] 13. Demo panel
  - Hidden panel opened by Shift+Alt+D or `?demo=1`; jump to premiere, jump to repeat, jump past due (disabled with reason without a rental), +1 hour, back to real time.
  - "DEMO CLOCK" indicator while an offset is active.
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

- [x] 14. Accessibility pass
  - Polite live region for greetings, due reminders, late notices and minute-level countdown.
  - Check every flow by keyboard only; check contrast of all text with effects on and adjust palette tokens to meet AA.
  - Check reduced-motion behaviour.
  - _Requirements: 10.1, 10.2, 10.3, 10.4_
  - Done: keyboard-only run of join, rent, demo jump, cursed tape, both return paths and tear-up; axe-core scan of 7 screens with 0 violations; contrast computed for every blended pairing (lowest 4.76 before the fix, now at least 5.76); reduced motion stops the tube flicker and grain and freezes the static.

- [x] 14.1 Mobile layout, covers and full shelf (live-site feedback)
  - Under 768px: swipe shelf with scroll-snap at 2.5 boxes, bottom-sheet "back of the box" dialog (X, swipe down, Escape, focus trap), collapsible member strip, sticky rental bar.
  - Desktop: detail panel scrolls into view when off screen; 4×2 shelf with a board under each row.
  - Duotone covers in the box colour with grain and wear.
  - Checked at 375×812, 390×844 and desktop; screenshots in `.kiro/artifacts/screenshots/`.
  - _Requirements: 2.1 to 2.6, 10.1 to 10.4_

- [x] 15. Final verification
  - `npm run lint`, `npm test`, `npm run test:tz`, `npm run build` all pass.
  - Manual run-through with the demo panel: join, rent, jump to 20:00 and 23:00, jump past due, see the cursed tape and late stamp, return, reload, tear up card.
  - Confirm protected files are unchanged with `git diff --stat -- LICENSE README.md .gitignore .kiro/steering`.
  - _Requirements: all_
  - Done: tsc, lint, 35 tests, the suite in 6 time zones and a clean build all pass. The demo run-through passed in a fresh browser: join, rent (due Fri 12:00), live at 20:00 and 23:00, past due turns the rental cursed, Return is blocked until the 40 s tape ends, return clears the rental, the LATE stamp survives a reload, and tear-up removes every `ahv:` key. LICENSE, .gitignore and `.kiro/steering` are unchanged by the agent; README changes are the Credits section only.

- [x] 16. Fullscreen TV and "Tomorrow on Channel 13"
  - `useFullscreen` with the Fullscreen API and a screen-mode fallback; "Fullscreen" button and F key in the player, the cursed tape and Channel 13; Escape exits; scanlines, OSD, captions and controls stay.
  - "Tomorrow on Channel 13" under tonight's listing with the next night's title, weekday and times.
  - Checked at 1280×800, 390×844, 844×390 and 667×375, in both modes.

- [x] 17. Sound design
  - `door-bell.mp3` once when the member steps inside (after joining, and the first view of the shelves on a return visit, with a 15 s retry if autoplay is blocked).
  - `tv-static.mp3` looping quietly on Channel 13 while off air; `music-box.mp3` looping quietly under the cursed tape while it plays. The ambience pauses under both.
  - Audio credits by creator on `/credits` and in README.
  - _Requirements: 12.1 to 12.7, 13.6 to 13.9_

- [x] 18. Sound feel
  - `LoopEngine`: 1.5 s fades for every bed, one reused element per bed, positions kept in sessionStorage so beds resume after jumps, page changes, reloads and tab switches.
  - Ambience at 15%, only on the shelves and counter (`useStoreAmbience`). Removed the unused film holds.
  - Removed the tracked `.DS_Store` files and ignored `.DS_Store`.
  - _Requirements: 14.1 to 14.5_

- [x] 19. Cursed tape consequences
  - `lib/cursed.ts` playback step function; "You looked away, [name]." on hidden tab or window blur while playing; rewind to 0:00 on leaving part-way with "Be kind. Rewind." next time (`leaveCursed` / `startCursed`, saved synchronously on pagehide).
  - Shelves locked while cursed and unwatched: banner, dimmed boxes, `aria-describedby`, Rent disabled with the same words; tear-up still works.
  - Property and unit tests 18 to 24, plus stored-flag tests.
  - Fixed the phone shelf column stretching to the swipe row's width (`min-w-0`), which had pushed the aisle sign and the lock banner off screen.
  - _Requirements: 15.1 to 15.9_

- [x] 20. Judge access
  - "For judges: demo clock" button fixed at the bottom of every page, above the phone rental bar; Shift+Alt+D and `?demo=1` kept.
  - "How to judge this in 2 minutes" in README.
  - _Requirements: 6.1, 16.1 to 16.4_

- [x] 21. A real store: 50 films in aisles
  - Found and checked 42 more films on Archive.org with `scripts/discover-films.mjs` (licence field, single MP4); taglines and original synopses for all 50; eight staff picks.
  - Hanging aisle signs (tab list), staff-pick cards, genre bands on the boxes, tagline and synopsis on the back.
  - Channel 13 rotates through the 24 horror films.
  - _Requirements: 17.1 to 17.5_

- [x] 22. The VCR at home
  - CRT power-on, blue VIDEO 1 screen, VCR panel with blinking 12:00, warning-card pre-roll, picture search on FF/REW, pause jitter, bouncing-logo screensaver.
  - _Requirements: 18.1 to 18.6_

- [x] 23. The answering machine
  - `machineMessages` with property tests 25 and 26; the machine on the player page; heard messages in `ahv:machine`; the header dot.
  - _Requirements: 19.1 to 19.4_

- [x] 24. Store identity
  - Icon, Apple touch icon, share image with alt text, Open Graph and Twitter metadata, theme colour, themed 404.
  - _Requirements: 20.1 to 20.3_
