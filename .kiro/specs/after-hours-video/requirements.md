# Requirements: After Hours Video

## Introduction

After Hours Video is a late-night VHS rental store and TV channel in the browser. A visitor becomes a member at the counter, rents one public-domain horror tape at a time, must return it by 12:00 the next day, and can catch Channel 13 when it airs at 20:00 or 23:00. A tape that is not returned on time turns into the cursed tape, and the store remembers.

This spec follows the steering files in `.kiro/steering/` (product.md, tech.md, design.md). Where this document and steering disagree, steering wins and this document should be corrected.

## Glossary

- **Member**: the visitor who has a member card in this browser.
- **Local time**: the time zone of the visitor's browser.
- **Store clock**: the single source of "now" for the app. It equals real time plus an optional demo offset.
- **Store day**: the store's business day. Store day D runs from 06:00:00.000 local time on calendar date D to 05:59:59.999 on D+1. An instant between 00:00 and 05:59:59.999 belongs to the previous calendar date's store day ("tonight").
- **Due time**: 12:00:00.000 local time on the calendar day after the store day of the rental. A rental from 06:00 to 23:59 on D is due D+1 12:00; a rental from 00:00 to 05:59 on D+1 is also due D+1 12:00.
- **Late**: the store clock is strictly after the due time and the tape has not been returned. Exactly 12:00:00.000 is on time.
- **Cursed rental**: a rental that has been detected as late. It stays cursed until returned, even if the store clock later moves back (for example, the demo clock is reset).
- **Night**: a local calendar date. Night D's broadcasts are the premiere at 20:00 on D and the repeat at 23:00 on D (which may run past midnight into D+1).
- **Airing window**: the interval `[start, start + runtime)` of a premiere or repeat.
- **Cursed tape**: the special catalogue entry that replaces a late rental.

## Requirements

### Requirement 1: Membership card

**User story:** As a first-time visitor, I want to give my name at the counter and get a member card, so that the store knows who I am.

#### Acceptance criteria

1. WHEN the app loads AND no member card exists in localStorage, THE app SHALL show the counter and ask for the visitor's name before showing the store, the player or Channel 13.
2. WHEN the visitor submits a name, THE app SHALL trim it and accept it only if it is 1 to 24 characters long; otherwise THE app SHALL show a readable inline error and keep focus in the name field.
3. WHEN a valid name is submitted, THE app SHALL create a member card with the name, a member number, and the join date (store clock, local date), save it to localStorage, and show the card.
4. THE member number SHALL be generated once, have the format `NNNN-NNNN` (digits), and never change for that card.
5. THE member card SHALL look like a laminated plastic store card with the name typed on it, per design.md.
6. WHILE a member card exists, THE app SHALL use the member's name in greetings, due-time reminders and late notices.
7. WHEN the app is reopened in the same browser, THE app SHALL restore the member card, rental and late history from localStorage.
8. WHEN the member chooses "Tear up card" AND confirms, THE app SHALL delete every After Hours Video key from localStorage (member, rental, late history, demo offset) and return to the counter.
9. THE "Tear up card" action SHALL require an explicit confirmation step so it cannot be triggered by a single accidental key press or click.

### Requirement 2: Store front

**User story:** As a member, I want to browse a dim video store shelf, so that I can pick a tape.

#### Acceptance criteria

1. THE store front SHALL show every rentable title from `/data/catalogue.json` as a VHS tape box on a shelf, showing title, year and runtime.
2. THE cursed tape SHALL NOT appear on the shelf.
3. WHILE the member has a tape out, THE shelf SHALL show that title's slot as empty or marked "rented" and SHALL show the due time on a sticker-style label in local time.
4. THE store front SHALL follow design.md: near-black background, fluorescent green-white light, faded VHS-box reds and blues, condensed display type for signage, no emoji, no glassmorphism, no purple gradients.
5. THE shelf SHALL be fully usable by keyboard, with a visible focus state on each tape box.
6. IF `/data/catalogue.json` fails validation, THEN THE build or dev server SHALL fail with a message that names the invalid entry and field.

### Requirement 3: Rentals

**User story:** As a member, I want to rent one tape and watch it until it is due, so that I have one film for the night.

#### Acceptance criteria

1. WHEN a member rents a tape AND has no tape out, THE app SHALL record the title, the rental time and the due time from the store clock and save them to localStorage.
2. WHILE the member has a tape out (on time or cursed), THE app SHALL prevent renting another tape and SHALL tell the member, by name, which tape to return first.
3. THE due time SHALL be 12:00:00.000 local time on the calendar day after the rental's store day (06:00 cut-off). A rental between 00:00:00.000 and 05:59:59.999 SHALL be due at 12:00 the same calendar day; a rental from 06:00:00.000 onwards SHALL be due at 12:00 the next calendar day. This holds across midnight, month and year ends, and daylight-saving changes.
4. WHILE the rental is not late, THE app SHALL play the rented title in a VHS-styled player with keyboard-operable PLAY, PAUSE, REW, FF and STOP controls and a monospace on-screen display.
5. WHILE the rental is not late, THE member SHALL be able to watch the tape any number of times.
6. WHEN the member returns a tape that is not cursed, THE app SHALL clear the rental and allow a new rental. Returning at exactly the due time counts as on time.
7. THE player SHALL show a due-time reminder that uses the member's name and the due time in local time.
8. THE player SHALL stream from the Archive.org MP4 file in a `<video>` element; IF no MP4 can be resolved, THEN THE player SHALL fall back to the Archive.org embed for that identifier.
9. Films SHALL NOT be stored in the repository.

### Requirement 4: Channel 13

**User story:** As a member, I want one film to air each night at a fixed time, so that I have something to look forward to and a repeat if I miss it.

#### Acceptance criteria

1. THE Channel 13 schedule SHALL live in `/data/catalogue.json` as an ordered rotation of rentable title IDs.
2. THE title for night D SHALL be `rotation[n mod rotation.length]`, where n is the number of local calendar days from a fixed epoch date in the JSON to D.
3. THE premiere of night D SHALL start at 20:00:00.000 local time on D, and the repeat SHALL start at 23:00:00.000 local time on D. Each airing lasts the title's runtime.
4. WHILE the store clock is inside an airing window, THE channel SHALL play that night's title positioned at `now - start`, like live TV, with no seek, rewind or fast-forward controls.
5. WHILE the store clock is inside the repeat window after midnight, THE channel SHALL keep airing the previous night's title.
6. WHILE the store clock is outside every airing window, THE channel SHALL show static and a countdown (hours, minutes, seconds) to the next airing start, naming the title and whether it is the premiere or repeat.
7. WHEN a countdown reaches zero, THE channel SHALL switch to the broadcast without a page reload.
8. THE on-screen display SHALL show "CH 13", "LIVE" during airings, and the local time.
9. IF a title's runtime is longer than 180 minutes, THEN catalogue validation SHALL reject it, so premiere and repeat cannot overlap.

### Requirement 5: Late fee

**User story:** As the store, I want late tapes to be replaced by the cursed tape and remembered, so that the rules have consequences.

#### Acceptance criteria

1. THE rental SHALL be late when the store clock is strictly after the due time and the tape has not been returned. Returning at exactly 12:00:00.000 is on time.
2. WHEN the app loads, or the store clock passes the due time while the app is open, AND the rental is late, THE app SHALL mark the rental cursed and replace the rented title with the cursed tape in the player and on the shelf label. A cursed rental SHALL stay cursed until it is returned, even if the store clock moves back before the due time.
3. WHEN a rental first becomes late, THE app SHALL append a late record (title, due time, time the lateness was detected) to the member's late history and save it. This SHALL happen exactly once per rental, however many times the app reloads or re-checks.
4. THE late check SHALL be derived from the stored due time and the store clock, so a tape that went late while the browser was closed is detected on the next visit.
5. WHILE the member has a late history, THE store SHALL acknowledge it by name in greetings and on the member card (for example, a stamped "LATE" mark and a count).
6. THE cursed tape SHALL be under 45 seconds long, SHALL show captions for any voiceover, and SHALL be playable and pausable by keyboard. It SHALL NOT offer seek, rewind or fast-forward.
7. WHILE the cursed tape has not been watched to the end, THE app SHALL block returning it and SHALL tell the member, by name, that it must be watched first.
8. WHEN the cursed tape plays to its end, THE app SHALL record that it was watched and save it, so a reload does not require watching it again.
9. WHEN the member returns a cursed tape that has been watched to the end, THE app SHALL clear the rental and allow a new rental, and SHALL keep the late history.
10. THE late fee SHALL be unsettling through the store's rules and words, not through jump scares or gore.

### Requirement 6: Demo controls

**User story:** As a judge, I want a panel to fake the current time, so that I can see airtime and the late fee without waiting.

#### Acceptance criteria

1. THE demo panel SHALL be closed by default and open with the "For judges: demo clock" button (Requirement 16), a keyboard shortcut (Shift+Alt+D), or by visiting any page with `?demo=1`.
2. THE demo panel SHALL offer: jump to the next premiere, jump to the next repeat, jump past the due time (only when a tape is out), advance one hour, and reset to real time.
3. THE demo panel SHALL change only the store clock offset; it SHALL NOT edit the rental, member or late history directly.
4. WHEN a jump is applied, every time-dependent view (shelf label, player, Channel 13, late check) SHALL update within one second without a reload.
5. THE demo offset SHALL persist in localStorage so a reload keeps the faked time, and SHALL be cleared by "reset to real time" and by "Tear up card".
6. WHILE a demo offset is active, THE app SHALL show a small, readable "DEMO CLOCK" indicator with the faked local time.

### Requirement 7: Starter catalogue

**User story:** As a store owner, I want a JSON catalogue, so that anyone can run their own store.

#### Acceptance criteria

1. (Superseded by Requirement 17, which grows the shelf to 50 films.) THE repository SHALL contain `/data/catalogue.json` with these 8 horror films from Archive.org, each a single MP4 with licence information on its item page: Night of the Living Dead (1968), Carnival of Souls (1962), House on Haunted Hill (1959), White Zombie (1932), The Last Man on Earth (1964), The Bat (1959), The Brain That Wouldn't Die (1962) and Attack of the Giant Leeches (1959). All 8 are in the Channel 13 rotation.
2. EACH film entry SHALL have: id, title, year, Archive.org identifier, MP4 file name, poster, runtime in minutes, licence (as listed on Archive.org), and sourceUrl (the item's `https://archive.org/details/{archiveId}` page). Catalogue validation SHALL reject a missing licence or a sourceUrl that does not match the identifier.
3. THE catalogue SHALL contain one cursed tape entry marked as cursed, with a placeholder source, a duration in seconds (1 to 44), and a captions file in `/public/media`. Catalogue validation SHALL reject a cursed tape of 45 seconds or longer.
4. THE catalogue SHALL contain the Channel 13 rotation and its epoch date.
5. THE cursed tape media in `/public/media` SHALL stay small (under 2 MB in total).

### Requirement 8: Project scaffold

**User story:** As the maintainer, I want Next.js added to the existing repo, so that I keep my licence, readme and steering.

#### Acceptance criteria

1. THE project SHALL use Next.js (App Router), TypeScript and Tailwind CSS, deployable on Vercel from main.
2. THE scaffold SHALL NOT delete or modify `LICENSE`, `README.md`, `.gitignore` or anything under `.kiro/` (other than adding this spec).
3. `.kiro` SHALL NOT be added to `.gitignore`.
4. THE app SHALL have no backend, accounts or passwords; all state lives in localStorage.

### Requirement 9: Time logic and testing

**User story:** As the maintainer, I want all time rules in one tested module, so that the store's rules are trustworthy.

#### Acceptance criteria

1. ALL time logic (store clock, store day, due time, late status, nightly title, airing windows, next airing, countdown, demo jumps) SHALL live in one module, `src/lib/time.ts`, as pure functions that take "now" as an argument.
2. THE module SHALL be tested with property-based tests using fast-check and Vitest.
3. THE tests SHALL cover due times (including the 06:00 store-day cut-off), airing and repeat windows, and late status, including instants at and around midnight, 06:00, 12:00, 20:00, 23:00, the end of each airing, month and year ends, leap days, and daylight-saving transitions.
4. THE test suite SHALL pass when run under several time zones (at least UTC, America/New_York, Europe/London, Asia/Kolkata, Australia/Lord_Howe and Pacific/Chatham).

### Requirement 10: Accessibility and motion

**User story:** As any visitor, I want the store to be readable and usable, so that the effects never get in the way.

#### Acceptance criteria

1. EVERY action SHALL be operable by keyboard with a visible focus state.
2. Text SHALL keep at least WCAG AA contrast against its background with scanline, noise and flicker effects on.
3. WHEN the user prefers reduced motion, THE app SHALL disable flicker, tracking-noise animation and screen jitter, and replace animated static with a still frame.
4. Countdown and late notices SHALL be announced to screen readers through a polite live region, updating no more than once a minute for the countdown.

### Requirement 11: Credits

**User story:** As a viewer and as the maintainer, I want every film credited with its source and licence, so that the store respects the terms the films are shared under.

#### Acceptance criteria

1. THE app SHALL have a Credits screen at `/credits`, reachable from the store's navigation by keyboard, and viewable without a member card.
2. THE Credits screen SHALL list every film in the catalogue with its title, year, a link to its Archive.org item page, and its licence, read from `/data/catalogue.json`.
3. THE Credits screen SHALL state that the films stream from Archive.org and that the cursed tape is original work made for this project.
4. `README.md` SHALL contain a Credits section with the same films, links and licences.

### Requirement 12: Sound

**User story:** As a visitor, I want the hum of the store and the clunk of a tape, but only if I ask for it.

#### Acceptance criteria

1. THE app SHALL have a store ambience loop and two short effects: tape insert (when a tape first plays in the deck) and tape eject (when a tape is returned). Further sounds are covered by Requirement 13.
2. Sound SHALL be OFF by default. A visible "Sound" toggle in the header SHALL turn it on and off, work by keyboard, and expose its state to assistive tech (pressed or not pressed).
3. THE sound preference SHALL be remembered in localStorage and cleared by "Tear up card".
4. THE app SHALL load audio from `/public/media/audio/` (`ambience.mp3`, `tape-in.mp3`, `tape-out.mp3`, `door-bell.mp3`, `tv-static.mp3`, `music-box.mp3`), and SHALL make no audio requests while sound is off.
5. IF an audio file is missing or cannot play, or the browser blocks audio, THEN THE app SHALL carry on silently with no visible error.
6. THE ambience SHALL play only on the shop floor (the shelves and the counter), not in the player or on Channel 13, and SHALL pause while the tab is hidden. (Superseded in detail by Requirement 14.)
7. THE Credits screen and README SHALL have an Audio section crediting Pixabay and the Pixabay Content License, and naming the creator of every sound file.

### Requirement 13: Fullscreen, tomorrow's listing and sound design

**User story:** As a member, I want to watch on the whole screen, know what's on tomorrow night, and hear the store come alive when I ask for sound, so that the store feels like a place.

#### Acceptance criteria

Fullscreen

1. THE player (including the cursed tape) and Channel 13 SHALL have a "Fullscreen" button and the F shortcut that fill the screen with the TV: bezel, scanlines, on-screen display, captions and controls. WHILE fullscreen, the button SHALL read "Exit fullscreen".
2. WHEN the member presses Escape, the button, or F again, THE app SHALL leave fullscreen.
3. IF the browser cannot make the TV fullscreen (for example iPhone Safari), THEN THE app SHALL cover the window with the same layout instead, stop the page behind from scrolling, and leave it with Escape, the button or F.
4. THE fullscreen controls SHALL be keyboard operable, keep focus on the control that was used, and fit on screen at phone sizes in both orientations.

Tomorrow on Channel 13

5. Under tonight's listing, Channel 13 SHALL show "Tomorrow on Channel 13" with the next night's title, year, weekday and its premiere and repeat times, from the same rotation rule as Requirement 4.2.

Sound design (all sounds follow Requirement 12: off by default, behind the toggle, silent on any failure)

6. WHEN a member steps inside the store (after joining with "Step inside", or on the first view of the shelves after the page loads), THE app SHALL play `door-bell.mp3` once. IF the browser blocks it on a fresh page load, THEN it SHALL play on the member's first click or key press within 15 seconds, or not at all. Moving between store pages SHALL NOT ring it again.
7. WHILE Channel 13 is off air (static and countdown), THE app SHALL loop `tv-static.mp3` quietly, and SHALL stop it when the broadcast starts.
8. WHILE the cursed tape is playing, THE app SHALL loop `music-box.mp3` quietly under it, and SHALL stop it when the tape is paused or finished.
9. WHILE a scene loop (static or music box) plays, THE store ambience SHALL pause. Scene loops SHALL also pause while the tab is hidden.

### Requirement 14: Sound feel

**User story:** As a member with sound on, I want the background sound to drift in and out and pick up where it left off, so that it feels like a room and not a playlist restarting.

#### Acceptance criteria

1. EVERY looping sound (ambience, TV static, music box) SHALL fade in and fade out over about 1.5 seconds instead of starting or stopping abruptly. One-shot effects (door bell, tape in, tape out) are not faded.
2. WHEN a loop stops and later starts again, THE app SHALL resume it from the position where it paused, never from the beginning. This SHALL hold after demo clock jumps, moves between pages (including full page loads and reloads in the same tab) and tab switches.
3. THE store ambience SHALL play at about 15% volume, and only while the shelves or the counter (joining, card issued) are shown. It SHALL fade out in the player, on Channel 13 and on the Credits page.
4. WHILE the TV static or the music box plays, THE store ambience SHALL stay silent.
5. THE repository SHALL NOT contain `.DS_Store` files, and `.gitignore` SHALL ignore them.

### Requirement 15: The cursed tape won't let you look away

**User story:** As the store, I want the cursed tape to notice when the member stops watching, so that the late fee has to be paid in full.

#### Acceptance criteria

1. WHEN the member switches tab, minimises the window or moves focus to another window while the cursed tape is playing, THE tape SHALL pause. Time spent away SHALL NOT count as watched.
2. WHEN the member comes back after the tape paused this way, THE TV SHALL show "You looked away, [name]." in the on-screen display style, and THE app SHALL announce the same words to screen readers. The message SHALL stay until the member presses Play. Looking away while the tape is already paused has no consequence.
3. Progress through the cursed tape SHALL be kept only while the member stays on the page. WHEN the member leaves the player part-way through (another page, a reload or closing the tab), THE tape SHALL rewind to 0:00.
4. WHEN the member next opens a tape rewound this way, THE TV SHALL show "Be kind. Rewind." until it is played, and the note under the TV (linked to the Play button) SHALL say why.
5. WHILE a cursed tape is out and has not been watched to the end, THE shelves SHALL be locked: every box dimmed, no box rentable, and the message "Finish your tape, [name]." shown above the shelf with a link to the player.
6. Keyboard and screen reader users SHALL get the same lock message: each tape box SHALL reference it (`aria-describedby`), and the Rent button on the back of any box SHALL be disabled with the same words as its reason.
7. WHEN the cursed tape has been watched to the end, THE shelves SHALL unlock (renting still waits for the return, as in Requirement 3.2).
8. "Tear up card" SHALL keep working while the shelves are locked, and SHALL be the only way out other than watching the tape.
9. These rules SHALL be covered by property or unit tests: shelf lock exactly while cursed and unwatched, tear-up always escapes, rewind on leaving, rewind never unlocking, playback time only counting while playing, and looking away pausing.

### Requirement 16: Judge access to the demo clock

**User story:** As a judge, I want an obvious way to reach the demo clock and a short script to follow, so that I can see the whole store in two minutes.

#### Acceptance criteria

1. EVERY page SHALL show a small, clearly labelled "For judges: demo clock" button fixed at the bottom of the screen that opens and closes the demo panel. Its accessible name SHALL be its visible text, and it SHALL expose whether the panel is open (`aria-expanded`).
2. THE button SHALL NOT cover the phone rental bar; it SHALL sit above it while the bar is shown.
3. THE Shift+Alt+D shortcut and `?demo=1` SHALL keep working.
4. README.md SHALL have a "How to judge this in 2 minutes" section near the top covering: join, rent, play, open the demo clock, jump to the 20:00 premiere, jump past due, watch the cursed tape, return it.

### Requirement 17: A real store (50 films in aisles)

**User story:** As a member, I want to browse a full video store, so that picking tonight's tape feels like walking the aisles in 1998.

#### Acceptance criteria

1. THE catalogue SHALL hold 50 films, each an Archive.org item with a public-domain or CC0 licence field and a single MP4 file, checked against the Archive.org API before it is added (`scripts/discover-films.mjs`). Each entry SHALL also have an aisle (horror, scifi, thrillers, comedy or family), a tagline of at most 60 characters and an original synopsis of at most 260 characters. Validation SHALL reject an unknown aisle, a missing tagline or synopsis, and an overlong one.
2. THE shelves SHALL be split into aisles shown as hanging signs: Staff picks (the default), Horror, Sci-fi, Thrillers, Comedy and Family. The signs SHALL be a keyboard tab list (arrows, Home and End) that exposes the selected aisle and how many tapes it holds.
3. Staff picks SHALL show a handwritten index card under each box with the clerk's name and note, and each box SHALL be described by its card for screen readers.
4. THE box's top band SHALL show its genre, and the back of the box SHALL show the tagline and synopsis, in the desktop panel and the phone sheet. The phone layout SHALL still fit one screen at 375×812 and 390×844 with no inner scroll in the sheet.
5. Channel 13 SHALL rotate through the horror aisle only.

### Requirement 18: The VCR at home

**User story:** As a member, I want the player to behave like a VCR, so that watching feels like putting a rental on at home.

#### Acceptance criteria

1. WHEN a tape is played from the beginning, THE player SHALL first show the store's own warning card ("This videocassette is the property of After Hours Video... Please be kind. Rewind.") and a "Feature presentation" card, then start the film. FF SHALL skip them, and Stop or Pause SHALL cancel them. Screen readers SHALL hear that the warning is playing and that FF skips it.
2. WHILE the film plays, FF SHALL search forward (fast, silent, with moving noise bars) and REW SHALL search backward until the start; pressing FF or REW again, or Play, SHALL return to normal play. WHILE paused or stopped, FF and REW SHALL skip 10 seconds. The pressed search button SHALL expose `aria-pressed`.
3. WHILE paused mid-film, the picture SHALL jitter with a noise band, and after 40 seconds without any deck action a screensaver SHALL show the store's logo drifting around the screen. Any deck action SHALL clear it.
4. A VCR front panel under the TV SHALL show the tape's label, the mode (PLAY, PAUSE, STOP, FF, REW) and the counter. With no tape, the TV SHALL show the blue VIDEO 1 input screen and the panel's clock SHALL blink 12:00.
5. THE TV SHALL switch on with a CRT power-on effect. All motion SHALL stop under reduced motion.
6. THE warning card SHALL NOT use the FBI seal or any real company's branding.

### Requirement 19: The answering machine

**User story:** As a member, I want the store to call me about my tape, so that it feels like the store knows me.

#### Acceptance criteria

1. WHILE a tape is out, the answering machine on the player page SHALL hold the store's messages, left on the store clock: a confirmation when the tape is rented, a reminder at 09:00 on the due day, a last call at 11:45, and, once the tape is late, a late call straight after 12:00 and another 30 minutes later.
2. Messages SHALL only appear once their time has passed on the store clock (so demo jumps leave them at once), oldest first, never twice.
3. A red light SHALL blink and the header's Player link SHALL show a dot (with "n new messages" for screen readers) while there are unplayed messages. "Play messages" SHALL show every message's transcript with its day and time and mark them heard. Heard messages SHALL be remembered in localStorage and cleared by "Tear up card".
4. These rules SHALL be covered by property tests.

### Requirement 20: Store identity

**User story:** As anyone sharing the link, I want it to look like After Hours Video everywhere, so that nothing gives away a template.

#### Acceptance criteria

1. THE site SHALL use its own icon (favicon, app icon and Apple touch icon) instead of the framework default.
2. THE site SHALL have a share image (1200×630) with alt text, Open Graph and Twitter card metadata, and a dark theme colour.
3. Unknown addresses SHALL show a themed "That tape isn't in our system" page with a link back to the shelves.
