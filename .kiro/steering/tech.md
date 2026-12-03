# Tech

## Stack
- Next.js (App Router), TypeScript, Tailwind CSS.
- No backend, no accounts and no passwords. All member, rental and late-fee state lives in the browser (localStorage), so anyone can test without logging in.
- Deployed on Vercel from the main branch.

## Membership card
- On first visit, the user gives their name at the counter and receives a member card (name, member number, join date).
- The store uses their name throughout: greetings, due-time reminders, late notices.
- The card persists in that browser until the user clears it. A "tear up card" option resets everything.
- Use localStorage, not sessionStorage, so rentals survive closing the tab.

## Content
- The catalogue and Channel 13 schedule live in /data/catalogue.json: title, year, Archive.org identifier, poster, runtime.
- Films stream from Archive.org. Prefer a <video> element using the Archive.org MP4 file so we can style our own VHS controls; fall back to the Archive.org embed if needed.
- The cursed tape clips live in /public/media and must stay small.

## Rules for building
- Keep LICENSE, README.md, .gitignore and the .kiro folder untouched unless asked. Never add .kiro to .gitignore.
- All time logic (due times, airtimes, repeats, late status) lives in one module, built so the current time can be faked for tests and demo controls.
- Write property-based tests (fast-check) for the time logic.
- Respect prefers-reduced-motion: glitch and flicker effects calm down for users who ask for less motion.
