# After Hours Video: assessment and a 1998–2001 plan

## What was checked
- **The live link couldn't be opened from here.** This sandbox only reaches package registries and GitHub; vercel.app, archive.org and Wikimedia all fail.
- **What's live:** commit 42d0484 on main, for which Vercel reports a successful deployment. I ran that same code in a browser while building PR #7, at desktop size, 375×812 and 390×844, and reviewed the code again for this assessment.
- **Not seen:** real films, real Archive.org covers, and the audio on a real phone.

## What already works (keep it)
- The rules carry the horror: due at noon, the cursed tape, and the store remembering you.
- Channel 13's schedule, the accessibility work, the sound design and the one-screen phone layout.

## Gaps a judge will notice
1. **Leftovers from the template.** The browser tab icon is the default Next.js icon from the scaffold (`src/app/favicon.ico`, unchanged since task 1). Unknown URLs show Next's default 404 page. There is no share image, so a link pasted into Devpost, Discord or Slack shows no preview.
2. **A thin shelf.** It has 8 films in one aisle. The back of the box has no synopsis or tagline. Covers are tinted random frames rather than box art.
3. **A modern player in a CRT frame.** REW and FF jump 10 seconds, and there's no warning screen, no trailers and no VCR.
4. **Channel 13 is a single screen**, with no station identity, no host and no way to change channel.
5. **"The store knows you" stops at the greeting and the LATE stamp.** It keeps no rental history, and reminders only appear as text.
6. **Heavy audio.** The ambience is 8.5 MB, the music box 3.5 MB and the static 2.3 MB, all about 256 kbps stereo. Re-encoding to 64 kbps mono cuts about 75%.
7. **One point of failure.** If Archive.org is down (it was offline for days in October 2024), every tape fails, and there's no "store closed" state.

## A night in 1998–2001: what to recreate

| Moment | Build | Size |
|---|---|---|
| Outside | Neon "OPEN" sign, rain on the glass, push the door to ring the bell | S |
| The aisles | Hanging aisle signs; a New Releases wall of identical boxes; empty spots marked "all copies out"; handwritten staff-pick cards; pull a box and flip it to read the back | M–L |
| The box | Original poster art, a tagline and a short original synopsis, the store's "2 NIGHTS" price sticker | M |
| The store computer | Green-screen title search, which also makes 50 films easy to reach by keyboard | M |
| The counter | Card scanned with a beep; a printed receipt with the due time; a "Be kind, rewind" fee if you return a tape mid-film, with hold-to-rewind and the motor whir | M |
| The VCR at home | Blinking 12:00; the CRT's power-on line; a blue "VIDEO 1" screen; the store's own warning card plus one or two public-domain trailers, skippable only by holding FF; FF and REW that scan with noise bars; a jittery pause; a tracking knob that fixes itself for keyboard and screen-reader users; auto-rewind at the end | M |
| Late-night TV | Channel buttons (CH 3 is your VCR, CH 13 the horror channel, CH 2 the listings); a scrolling listings channel built from the real schedule; an original horror host with bumpers around the film | M–L |
| The early 2000s | A DVD shelf arriving at the back; when the TV sits paused, the store's logo bounces around the screen, waiting to hit the corner | S |
| The next morning | An answering machine with a blinking light. The store leaves messages: a reminder at 09:00, another at 11:45, and stranger ones once you're late. Transcripts are shown on screen | M |

## Suggested order
1. **First impressions** (1–2 days): a real icon, a share image and a themed 404 page; the CRT power-on, VCR panel and blue screen; the warning-and-trailer pre-roll; synopses for the current 8 films; re-encoded audio.
2. **A real store** (3–4 days): 50 films in signed aisles; a "New to the public domain" wall (Dracula, Frankenstein and Jekyll, from 1 January 2027); staff picks and all-copies-out boxes; poster art; the search terminal; the counter receipt and rewind fee; `npm run catalogue:check`.
3. **The store knows you** (3–4 days): the answering machine; rental history and the clerk's recommendations; channel buttons, the listings channel and the host; the bouncing logo.

## Guardrails
- **The core rules stay:** the noon due time, one tape at a time, and no jump scares.
- **Every brand is the store's own.** No Blockbuster or Hollywood Video names or colours. No FBI seal, which is restricted by law. No DVD Video logo and no TV Guide or Prevue branding.
- **All new writing is original:** synopses and the host's lines, not copied from Wikipedia or IMDb.
- **Accessibility applies to every new mechanic:** each works by keyboard and screen reader and has a reduced-motion version.
