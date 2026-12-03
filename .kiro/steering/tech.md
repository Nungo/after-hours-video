# Tech

## Stack
- Next.js (App Router), TypeScript, Tailwind CSS.
- No backend and no accounts. Rental and late-fee state live in the browser (localStorage), so anyone can test without logging in.
- Deployed on Vercel from the main branch.

## Content
- The catalogue and Channel 13 schedule live in /data/catalogue.json: title, year, Archive.org identifier, poster, runtime.
- Films stream from Archive.org. Prefer a <video> element using the Archive.org MP4 file so we can style our own VHS controls; fall back to the Archive.org embed if needed.
- The cursed tape clips live in /public/media and must stay small.

## Rules for building
- Keep LICENSE, README.md, .gitignore and the .kiro folder untouched unless asked. Never add .kiro to .gitignore.
- All time logic (due times, airtimes, repeats, late status) lives in one module, built so the current time can be faked for tests and demo controls.
- Write property-based tests (fast-check) for the time logic.
- Respect prefers-reduced-motion: glitch and flicker effects calm down for users who ask for less motion.
