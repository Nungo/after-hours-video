/**
 * Display formatting in the visitor's local time zone. No rules live here;
 * the time rules are in time.ts. English, 24-hour clock, like a store receipt.
 */
import { HOUR, MINUTE, type Ms } from "./time";

const LOCALE = "en-GB";

function parts(t: Ms, options: Intl.DateTimeFormatOptions) {
  const map: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat(LOCALE, options).formatToParts(t)) map[p.type] = p.value;
  return map;
}

/** "03 DEC 2026" */
export function formatCardDate(t: Ms): string {
  const p = parts(t, { day: "2-digit", month: "short", year: "numeric" });
  return `${p.day} ${p.month} ${p.year}`.toUpperCase();
}

/** "12:00" */
export function formatClock(t: Ms): string {
  const p = parts(t, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${p.hour}:${p.minute}`;
}

/** "Fri 12:00", for sticker labels. */
export function formatDueShort(t: Ms): string {
  return `${parts(t, { weekday: "short" }).weekday} ${formatClock(t)}`;
}

/** "Friday at 12:00", for sentences. */
export function formatDueLong(t: Ms): string {
  return `${parts(t, { weekday: "long" }).weekday} at ${formatClock(t)}`;
}

/** "21 hours 37 minutes", "37 minutes", "under a minute". */
export function formatTimeLeft(ms: Ms): string {
  if (ms < MINUTE) return "under a minute";
  const h = Math.floor(ms / HOUR);
  const m = Math.floor((ms % HOUR) / MINUTE);
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (h === 0) return unit(m, "minute");
  return m === 0 ? unit(h, "hour") : `${unit(h, "hour")} ${unit(m, "minute")}`;
}

/** "23:00:04" */
export function formatClockSeconds(t: Ms): string {
  const p = parts(t, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  return `${p.hour}:${p.minute}:${p.second}`;
}

/** Tape position, "0:42:10". */
export function formatTapePosition(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
