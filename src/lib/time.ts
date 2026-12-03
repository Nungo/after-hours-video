/**
 * All time logic for After Hours Video.
 *
 * Every function is pure and takes "now" as an argument, so tests and the demo
 * clock can fake time. "Local" means the runtime's time zone.
 *
 * Wall-clock anchors (06:00, 12:00, 20:00, 23:00) are built from local calendar
 * fields, never by adding 24 hours, so daylight-saving changes don't move them.
 * Durations (airing length, demo "+1 hour") are absolute milliseconds.
 */

export type Ms = number;

export const SECOND: Ms = 1_000;
export const MINUTE: Ms = 60 * SECOND;
export const HOUR: Ms = 60 * MINUTE;

/** Rentals before this local hour belong to the previous night's store day. */
export const STORE_DAY_CUTOFF_HOUR = 6;
export const DUE_HOUR = 12;
export const PREMIERE_HOUR = 20;
export const REPEAT_HOUR = 23;

/** How far past the due time "jump past due" lands. */
export const PAST_DUE_MARGIN: Ms = MINUTE;

// ---------------------------------------------------------------------------
// Store clock

/** The store's "now": real time plus the demo offset. */
export function storeNow(realNow: Ms, offsetMs: Ms): Ms {
  return realNow + offsetMs;
}

// ---------------------------------------------------------------------------
// Calendar helpers. A date key is a local calendar date "YYYY-MM-DD".

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

function parseDateKey(key: string): [number, number, number] {
  const [y, m, d] = key.split("-").map(Number);
  return [y, m, d];
}

function keyOf(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local calendar date of an instant. */
export function localDateKey(t: Ms): string {
  return keyOf(new Date(t));
}

/** The instant of a local wall-clock time on a local date. */
export function atLocalTime(dateKey: string, hours: number, minutes = 0): Ms {
  const [y, m, d] = parseDateKey(dateKey);
  return new Date(y, m - 1, d, hours, minutes, 0, 0).getTime();
}

/** Calendar date n days after (or before, if negative) a date key. */
export function addLocalDays(dateKey: string, n: number): string {
  const [y, m, d] = parseDateKey(dateKey);
  // Local noon avoids zones where midnight is skipped on a DST change.
  return keyOf(new Date(y, m - 1, d + n, 12));
}

/** Whole calendar days from one date key to another. Independent of DST. */
export function daysBetween(fromKey: string, toKey: string): number {
  const [y1, m1, d1] = parseDateKey(fromKey);
  const [y2, m2, d2] = parseDateKey(toKey);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / (24 * HOUR));
}

export type PartOfDay = "small-hours" | "morning" | "afternoon" | "evening";

/** For greetings: 00–05 small hours, 06–11 morning, 12–17 afternoon, 18–23 evening (local). */
export function partOfDay(t: Ms): PartOfDay {
  const h = new Date(t).getHours();
  if (h < STORE_DAY_CUTOFF_HOUR) return "small-hours";
  if (h < DUE_HOUR) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}

// ---------------------------------------------------------------------------
// Rentals

/**
 * The store day an instant belongs to. A store day runs from 06:00 on its date
 * to 05:59:59.999 the next morning, so 00:00 to 05:59 counts as "tonight".
 */
export function storeDayKey(t: Ms): string {
  const today = localDateKey(t);
  return new Date(t).getHours() < STORE_DAY_CUTOFF_HOUR ? addLocalDays(today, -1) : today;
}

/** 12:00 local on the calendar day after the rental's store day. */
export function dueTime(rentedAt: Ms): Ms {
  return atLocalTime(addLocalDays(storeDayKey(rentedAt), 1), DUE_HOUR);
}

/** Late means strictly after the due time. Exactly 12:00:00.000 is on time. */
export function isLate(dueAt: Ms, now: Ms): boolean {
  return now > dueAt;
}

export function timeUntilDue(dueAt: Ms, now: Ms): Ms {
  return Math.max(0, dueAt - now);
}

// ---------------------------------------------------------------------------
// Channel 13

export type Slot = "premiere" | "repeat";

export interface Schedule {
  /** Local date that airs rotation[0]. */
  epoch: string;
  rotation: readonly string[];
}

export interface Airing {
  /** Local date of the night this airing belongs to. */
  night: string;
  slot: Slot;
  start: Ms;
  /** Exclusive. */
  end: Ms;
}

export type ChannelStatus =
  | { kind: "on-air"; airing: Airing; filmId: string; offsetMs: Ms }
  | { kind: "off-air"; next: Airing; filmId: string; countdownMs: Ms };

export type RuntimeOf = (filmId: string) => number;

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** The rotation title for a night. Works for nights before the epoch too. */
export function titleForNight(night: string, epoch: string, rotation: readonly string[]): string {
  if (rotation.length === 0) throw new Error("Channel 13 rotation is empty");
  return rotation[mod(daysBetween(epoch, night), rotation.length)];
}

/** Premiere at 20:00 and repeat at 23:00 on a night, each lasting the runtime. */
export function airingsForNight(night: string, runtimeMin: number): [Airing, Airing] {
  const length = runtimeMin * MINUTE;
  const premiere = atLocalTime(night, PREMIERE_HOUR);
  const repeat = atLocalTime(night, REPEAT_HOUR);
  return [
    { night, slot: "premiere", start: premiere, end: premiere + length },
    { night, slot: "repeat", start: repeat, end: repeat + length },
  ];
}

interface ScheduledAiring {
  airing: Airing;
  filmId: string;
}

/** Airings of the previous, current and next night around an instant, in start order. */
function airingsAround(now: Ms, schedule: Schedule, runtimeOf: RuntimeOf): ScheduledAiring[] {
  const today = localDateKey(now);
  return [-1, 0, 1].flatMap((n) => {
    const night = addLocalDays(today, n);
    const filmId = titleForNight(night, schedule.epoch, schedule.rotation);
    return airingsForNight(night, runtimeOf(filmId)).map((airing) => ({ airing, filmId }));
  });
}

/**
 * What Channel 13 shows at an instant. The previous night's repeat is included,
 * because it can still be running after midnight.
 */
export function channelStatus(now: Ms, schedule: Schedule, runtimeOf: RuntimeOf): ChannelStatus {
  const airings = airingsAround(now, schedule, runtimeOf);

  const live = airings.find(({ airing }) => airing.start <= now && now < airing.end);
  if (live) {
    return { kind: "on-air", airing: live.airing, filmId: live.filmId, offsetMs: now - live.airing.start };
  }

  // Tomorrow's premiere is always after now, so there is always a next airing.
  const next = airings.find(({ airing }) => airing.start > now)!;
  return { kind: "off-air", next: next.airing, filmId: next.filmId, countdownMs: next.airing.start - now };
}

/** "HH:MM:SS", rounding up so the display reaches 00:00:00 only at airtime. */
export function formatCountdown(ms: Ms): string {
  const total = Math.max(0, Math.ceil(ms / SECOND));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

// ---------------------------------------------------------------------------
// Demo jumps. Each returns a new offset; none touches rental or member state.

/**
 * Offset that puts the store clock at the start of an airing in the given slot:
 * the one on air now if there is one (so the judge sees it from the top),
 * otherwise the next one.
 */
export function offsetToNextAiring(
  realNow: Ms,
  offsetMs: Ms,
  slot: Slot,
  schedule: Schedule,
  runtimeOf: RuntimeOf,
): Ms {
  const now = storeNow(realNow, offsetMs);
  const target = airingsAround(now, schedule, runtimeOf)
    .map(({ airing }) => airing)
    .find((a) => a.slot === slot && now < a.end)!;
  return target.start - realNow;
}

/** Offset that puts the store clock one minute past a due time. */
export function offsetPastDue(realNow: Ms, dueAt: Ms): Ms {
  return dueAt + PAST_DUE_MARGIN - realNow;
}

export function offsetPlusHours(offsetMs: Ms, hours: number): Ms {
  return offsetMs + hours * HOUR;
}
