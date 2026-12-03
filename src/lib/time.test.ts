import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  HOUR,
  MINUTE,
  PAST_DUE_MARGIN,
  addLocalDays,
  airingsForNight,
  atLocalTime,
  channelStatus,
  daysBetween,
  dueTime,
  formatCountdown,
  isLate,
  localDateKey,
  offsetPastDue,
  offsetPlusHours,
  offsetToNextAiring,
  partOfDay,
  storeDayKey,
  storeNow,
  titleForNight,
  type Ms,
  type Schedule,
  type Slot,
} from "./time";

// These tests run under several zones via `npm run test:tz`.
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const RUNS = { numRuns: 400 };

// ---------------------------------------------------------------------------
// Helpers that read local fields directly, as an independent oracle.

function localInstant(key: string, h: number, m = 0, s = 0, ms = 0): Ms {
  const [y, mo, d] = key.split("-").map(Number);
  return new Date(y, mo - 1, d, h, m, s, ms).getTime();
}

function localFields(t: Ms) {
  const d = new Date(t);
  return { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds(), ms: d.getMilliseconds() };
}

/** True if the wall-clock time exists on that date (not skipped by DST). */
function wallExists(key: string, h: number, m = 0, s = 0, ms = 0): boolean {
  const t = localInstant(key, h, m, s, ms);
  const f = localFields(t);
  return localDateKey(t) === key && f.h === h && f.m === m && f.s === s && f.ms === ms;
}

/** Local wall-clock reading of an instant, as ms, for comparing wall-clock gaps. */
const wall = (t: Ms) => t - new Date(t).getTimezoneOffset() * MINUTE;

// ---------------------------------------------------------------------------
// Generators

const FIRST_DAY = "1990-01-01";
const LAST_DAY = "2100-12-30";
const SPAN_DAYS = daysBetween(FIRST_DAY, LAST_DAY);

/** Every DST (or other offset) change in this zone between 1990 and 2100. */
const OFFSET_CHANGES: Ms[] = (() => {
  const changes: Ms[] = [];
  const step = 6 * HOUR;
  const end = localInstant(LAST_DAY, 0);
  for (let t = localInstant(FIRST_DAY, 0); t < end; t += step) {
    if (new Date(t).getTimezoneOffset() !== new Date(t + step).getTimezoneOffset()) {
      let lo = t;
      let hi = t + step;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (new Date(mid).getTimezoneOffset() === new Date(t).getTimezoneOffset()) lo = mid;
        else hi = mid;
      }
      changes.push(hi);
    }
  }
  return changes;
})();

const uniformDate = fc.integer({ min: 0, max: SPAN_DAYS }).map((n) => addLocalDays(FIRST_DAY, n));

const monthEnd = fc
  .record({ y: fc.integer({ min: 1990, max: 2099 }), m: fc.integer({ min: 1, max: 12 }) })
  .map(({ y, m }) => localDateKey(new Date(y, m, 0, 12).getTime()));

const leapDay = fc
  .integer({ min: 1990, max: 2099 })
  .filter((y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)
  .chain((y) => fc.constantFrom(`${y}-02-28`, `${y}-02-29`, `${y}-03-01`));

const yearEnd = fc.integer({ min: 1990, max: 2099 }).chain((y) => fc.constantFrom(`${y}-12-31`, `${y + 1}-01-01`));

const dstDate =
  OFFSET_CHANGES.length > 0
    ? fc
        .tuple(fc.constantFrom(...OFFSET_CHANGES), fc.integer({ min: -1, max: 1 }))
        .map(([t, n]) => addLocalDays(localDateKey(t), n))
    : uniformDate;

const edgeDate = fc.oneof(uniformDate, monthEnd, leapDay, yearEnd, dstDate);

const EDGE_TIMES: [number, number, number, number][] = [
  [0, 0, 0, 0],
  [23, 59, 59, 999],
  [5, 59, 59, 999],
  [6, 0, 0, 0],
  [11, 59, 59, 999],
  [12, 0, 0, 0],
  [12, 0, 0, 1],
  [19, 59, 59, 999],
  [20, 0, 0, 0],
  [22, 59, 59, 999],
  [23, 0, 0, 0],
];

const wallTime = fc.tuple(
  fc.integer({ min: 0, max: 23 }),
  fc.integer({ min: 0, max: 59 }),
  fc.integer({ min: 0, max: 59 }),
  fc.integer({ min: 0, max: 999 }),
);

const uniformInstant = fc.integer({ min: localInstant(FIRST_DAY, 0), max: localInstant(LAST_DAY, 0) });

const edgeInstant = fc
  .tuple(edgeDate, fc.constantFrom(...EDGE_TIMES), fc.integer({ min: -2, max: 2 }))
  .map(([key, [h, m, s, ms], jitter]) => localInstant(key, h, m, s, ms) + jitter);

const nearOffsetChange =
  OFFSET_CHANGES.length > 0
    ? fc
        .tuple(fc.constantFrom(...OFFSET_CHANGES), fc.integer({ min: -3 * HOUR, max: 3 * HOUR }))
        .map(([t, d]) => t + d)
    : uniformInstant;

const instant = fc.oneof(uniformInstant, edgeInstant, nearOffsetChange);

const IDS = ["a", "b", "c", "d", "e", "f"] as const;
const runtime = fc.oneof(fc.integer({ min: 1, max: 180 }), fc.constantFrom(1, 59, 60, 61, 179, 180));

const scheduleArb = fc
  .record({
    epoch: uniformDate,
    rotation: fc.array(fc.constantFrom(...IDS), { minLength: 1, maxLength: 8 }),
    runtimes: fc.tuple(...IDS.map(() => runtime)),
  })
  .map(({ epoch, rotation, runtimes }) => {
    const byId = Object.fromEntries(IDS.map((id, i) => [id, runtimes[i]]));
    const schedule: Schedule = { epoch, rotation };
    return { schedule, runtimeOf: (id: string) => byId[id] };
  });

const slotArb = fc.constantFrom<Slot>("premiere", "repeat");

function scheduledAirings(night: string, schedule: Schedule, runtimeOf: (id: string) => number) {
  const filmId = titleForNight(night, schedule.epoch, schedule.rotation);
  return airingsForNight(night, runtimeOf(filmId)).map((airing) => ({ airing, filmId }));
}

// ---------------------------------------------------------------------------

describe(`time logic (TZ=${TZ})`, () => {
  it("finds offset changes in zones that have them", () => {
    if (["UTC", "Asia/Kolkata"].includes(TZ)) expect(OFFSET_CHANGES).toHaveLength(0);
    if (["America/New_York", "Europe/London", "Australia/Lord_Howe", "Pacific/Chatham"].includes(TZ)) {
      expect(OFFSET_CHANGES.length).toBeGreaterThan(100);
    }
  });

  describe("due time", () => {
    it("1. lands at 12:00:00.000 local on the day after the store day", () => {
      fc.assert(
        fc.property(instant, (t) => {
          const due = dueTime(t);
          expect(localFields(due)).toEqual({ h: 12, m: 0, s: 0, ms: 0 });
          expect(localDateKey(due)).toBe(addLocalDays(storeDayKey(t), 1));
        }),
        RUNS,
      );
    });

    it("2. is between 6 and 30 wall-clock hours after the rental", () => {
      fc.assert(
        fc.property(instant, (t) => {
          const due = dueTime(t);
          expect(due).toBeGreaterThan(t);
          const gap = wall(due) - wall(t);
          expect(gap).toBeGreaterThan(6 * HOUR);
          expect(gap).toBeLessThanOrEqual(30 * HOUR);
        }),
        RUNS,
      );
    });

    it("3. is the same just before and just after midnight", () => {
      fc.assert(
        fc.property(edgeDate, (d) => {
          const before = localInstant(d, 23, 59, 59, 999);
          const after = localInstant(addLocalDays(d, 1), 0, 0, 0, 0);
          expect(dueTime(before)).toBe(dueTime(after));
          expect(dueTime(after)).toBe(atLocalTime(addLocalDays(d, 1), 12));
        }),
        RUNS,
      );
    });

    it("4. is the same for every rental in one store day (06:00 to 05:59)", () => {
      fc.assert(
        fc.property(
          edgeDate,
          fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
          fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
          (d, u1, u2) => {
            const open = atLocalTime(d, 6);
            const close = atLocalTime(addLocalDays(d, 1), 6);
            const t1 = open + Math.floor(u1 * (close - open));
            const t2 = open + Math.floor(u2 * (close - open));
            expect(storeDayKey(t1)).toBe(d);
            expect(dueTime(t1)).toBe(dueTime(t2));
            expect(dueTime(t1)).toBe(atLocalTime(addLocalDays(d, 1), 12));
          },
        ),
        RUNS,
      );
    });

    it("15. uses a 06:00 cut-off: 00:00 to 05:59 is due 12:00 the same day", () => {
      fc.assert(
        fc.property(edgeDate, wallTime, (d, [h, m, s, ms]) => {
          fc.pre(wallExists(d, h, m, s, ms));
          const due = dueTime(localInstant(d, h, m, s, ms));
          const expectedDate = h < 6 ? d : addLocalDays(d, 1);
          expect(due).toBe(localInstant(expectedDate, 12));
        }),
        RUNS,
      );
    });

    it("15. splits store days exactly at 06:00", () => {
      fc.assert(
        fc.property(edgeDate, (d) => {
          const last = dueTime(localInstant(d, 5, 59, 59, 999));
          const first = dueTime(localInstant(d, 6, 0, 0, 0));
          expect(localDateKey(last)).toBe(d);
          expect(localDateKey(first)).toBe(addLocalDays(localDateKey(last), 1));
        }),
        RUNS,
      );
    });

    it("matches hand-picked examples", () => {
      expect(dueTime(localInstant("2026-12-03", 6))).toBe(localInstant("2026-12-04", 12));
      expect(dueTime(localInstant("2026-12-03", 23, 59, 59, 999))).toBe(localInstant("2026-12-04", 12));
      expect(dueTime(localInstant("2026-12-04", 0, 30))).toBe(localInstant("2026-12-04", 12));
      expect(dueTime(localInstant("2026-12-04", 5, 59, 59, 999))).toBe(localInstant("2026-12-04", 12));
      expect(dueTime(localInstant("2026-12-31", 21))).toBe(localInstant("2027-01-01", 12));
      expect(dueTime(localInstant("2028-02-28", 21))).toBe(localInstant("2028-02-29", 12));
      expect(dueTime(localInstant("2027-03-01", 3))).toBe(localInstant("2027-03-01", 12));
    });
  });

  describe("late status", () => {
    it("5. is on time at exactly the due time and late 1 ms after", () => {
      fc.assert(
        fc.property(instant, (t) => {
          const due = dueTime(t);
          expect(isLate(due, due - 1)).toBe(false);
          expect(isLate(due, due)).toBe(false);
          expect(isLate(due, due + 1)).toBe(true);
        }),
        RUNS,
      );
    });

    it("6. stays late once late", () => {
      fc.assert(
        fc.property(instant, instant, fc.nat({ max: 400 * 24 * HOUR }), (rented, a, step) => {
          const due = dueTime(rented);
          fc.pre(isLate(due, a));
          expect(isLate(due, a + step)).toBe(true);
        }),
        RUNS,
      );
    });
  });

  describe("Channel 13", () => {
    it("8. airs at 20:00 and 23:00 local for exactly the runtime", () => {
      fc.assert(
        fc.property(edgeDate, runtime, (night, r) => {
          const [premiere, repeat] = airingsForNight(night, r);
          expect(localDateKey(premiere.start)).toBe(night);
          expect(localDateKey(repeat.start)).toBe(night);
          expect(localFields(premiere.start)).toEqual({ h: 20, m: 0, s: 0, ms: 0 });
          expect(localFields(repeat.start)).toEqual({ h: 23, m: 0, s: 0, ms: 0 });
          expect(premiere.end - premiere.start).toBe(r * MINUTE);
          expect(repeat.end - repeat.start).toBe(r * MINUTE);
          expect(premiere.end).toBeLessThanOrEqual(repeat.start);
        }),
        RUNS,
      );
    });

    it("7 and 10. is on air exactly when inside one window, with a matching offset", () => {
      fc.assert(
        fc.property(instant, scheduleArb, (now, { schedule, runtimeOf }) => {
          const today = localDateKey(now);
          const containing = [addLocalDays(today, -1), today]
            .flatMap((n) => scheduledAirings(n, schedule, runtimeOf))
            .filter(({ airing }) => airing.start <= now && now < airing.end);
          expect(containing.length).toBeLessThanOrEqual(1);

          const status = channelStatus(now, schedule, runtimeOf);
          expect(status.kind === "on-air").toBe(containing.length === 1);
          if (status.kind === "on-air") {
            expect(status.airing).toEqual(containing[0].airing);
            expect(status.filmId).toBe(containing[0].filmId);
            expect(status.offsetMs).toBeGreaterThanOrEqual(0);
            expect(status.offsetMs).toBeLessThan(runtimeOf(status.filmId) * MINUTE);
            expect(status.airing.start + status.offsetMs).toBe(now);
          }
        }),
        RUNS,
      );
    });

    it("9. keeps airing the previous night's repeat after midnight", () => {
      fc.assert(
        fc.property(
          edgeDate,
          scheduleArb,
          fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
          (night, { schedule, runtimeOf }, u) => {
            const filmId = titleForNight(night, schedule.epoch, schedule.rotation);
            const [, repeat] = airingsForNight(night, runtimeOf(filmId));
            const midnight = localInstant(addLocalDays(night, 1), 0);
            fc.pre(repeat.end > midnight);
            const now = midnight + Math.floor(u * (repeat.end - midnight));
            const status = channelStatus(now, schedule, runtimeOf);
            expect(status.kind).toBe("on-air");
            if (status.kind !== "on-air") return;
            expect(status.airing.slot).toBe("repeat");
            expect(status.airing.night).toBe(night);
            expect(status.filmId).toBe(filmId);
          },
        ),
        RUNS,
      );
    });

    it("11. counts down to the first airing after now", () => {
      fc.assert(
        fc.property(instant, scheduleArb, (now, { schedule, runtimeOf }) => {
          const status = channelStatus(now, schedule, runtimeOf);
          fc.pre(status.kind === "off-air");
          if (status.kind !== "off-air") return;
          expect(status.next.start).toBeGreaterThan(now);
          expect(status.countdownMs).toBe(status.next.start - now);
          expect(status.filmId).toBe(titleForNight(status.next.night, schedule.epoch, schedule.rotation));
          const today = localDateKey(now);
          const skipped = [-1, 0, 1]
            .flatMap((n) => scheduledAirings(addLocalDays(today, n), schedule, runtimeOf))
            .filter(({ airing }) => airing.start > now && airing.start < status.next.start);
          expect(skipped).toEqual([]);
          expect(status.countdownMs).toBeLessThanOrEqual(24 * HOUR + 2 * HOUR);
        }),
        RUNS,
      );
    });

    it("12. switches exactly at the start and end of each airing", () => {
      fc.assert(
        fc.property(edgeDate, scheduleArb, slotArb, (night, { schedule, runtimeOf }, slot) => {
          const { airing } = scheduledAirings(night, schedule, runtimeOf).find((a) => a.airing.slot === slot)!;
          const at = (t: Ms) => channelStatus(t, schedule, runtimeOf);
          const isThis = (t: Ms) => {
            const s = at(t);
            return s.kind === "on-air" && s.airing.start === airing.start;
          };

          // Just before: not this airing. If off air, it's counting down to it.
          expect(isThis(airing.start - 1)).toBe(false);
          const before = at(airing.start - 1);
          if (before.kind === "off-air") {
            expect(before.next).toEqual(airing);
            expect(before.countdownMs).toBe(1);
            expect(formatCountdown(before.countdownMs)).toBe("00:00:01");
          }

          const start = at(airing.start);
          expect(start.kind === "on-air" && start.offsetMs === 0 && isThis(airing.start)).toBe(true);
          expect(isThis(airing.end - 1)).toBe(true);
          expect(isThis(airing.end)).toBe(false);
        }),
        RUNS,
      );
    });

    it("13. rotates through the titles, including before the epoch", () => {
      fc.assert(
        fc.property(uniformDate, scheduleArb, (night, { schedule }) => {
          const { epoch, rotation } = schedule;
          const title = titleForNight(night, epoch, rotation);
          expect(rotation).toContain(title);
          expect(titleForNight(addLocalDays(night, rotation.length), epoch, rotation)).toBe(title);
          expect(titleForNight(addLocalDays(night, -rotation.length), epoch, rotation)).toBe(title);
          expect(titleForNight(epoch, epoch, rotation)).toBe(rotation[0]);
          expect(titleForNight(addLocalDays(epoch, -1), epoch, rotation)).toBe(rotation[rotation.length - 1]);
        }),
        RUNS,
      );
    });

    it("formats countdowns as HH:MM:SS, rounding up", () => {
      expect(formatCountdown(0)).toBe("00:00:00");
      expect(formatCountdown(1)).toBe("00:00:01");
      expect(formatCountdown(1000)).toBe("00:00:01");
      expect(formatCountdown(1001)).toBe("00:00:02");
      expect(formatCountdown(3 * HOUR + 25 * MINUTE + 7000)).toBe("03:25:07");
    });
  });

  describe("store clock and demo jumps", () => {
    const offset = fc.integer({ min: -30 * 24 * HOUR, max: 30 * 24 * HOUR });

    it("adds the offset to real time", () => {
      fc.assert(
        fc.property(instant, offset, fc.integer({ min: -48, max: 48 }), (real, o, h) => {
          expect(storeNow(real, o)).toBe(real + o);
          expect(storeNow(real, offsetPlusHours(o, h)) - storeNow(real, o)).toBe(h * HOUR);
        }),
        RUNS,
      );
    });

    it("14. jumps to the start of an airing in the chosen slot", () => {
      fc.assert(
        fc.property(instant, offset, slotArb, scheduleArb, (real, o, slot, { schedule, runtimeOf }) => {
          const before = storeNow(real, o);
          const jumped = storeNow(real, offsetToNextAiring(real, o, slot, schedule, runtimeOf));
          const status = channelStatus(jumped, schedule, runtimeOf);
          expect(status.kind).toBe("on-air");
          if (status.kind !== "on-air") return;
          expect(status.airing.slot).toBe(slot);
          expect(status.offsetMs).toBe(0);
          // Either a later airing, or a replay of the one airing right now.
          const replay = status.airing.start <= before && before < status.airing.end;
          expect(jumped > before || replay).toBe(true);
          // Never more than a day and a bit ahead.
          expect(jumped - before).toBeLessThanOrEqual(26 * HOUR);
        }),
        RUNS,
      );
    });

    it("14. jumps past the due time", () => {
      fc.assert(
        fc.property(instant, instant, (real, rented) => {
          const due = dueTime(rented);
          const now = storeNow(real, offsetPastDue(real, due));
          expect(now).toBe(due + PAST_DUE_MARGIN);
          expect(isLate(due, now)).toBe(true);
        }),
        RUNS,
      );
    });
  });

  describe("calendar helpers", () => {
    it("round-trips days and keeps dates real", () => {
      fc.assert(
        fc.property(edgeDate, fc.integer({ min: -800, max: 800 }), (d, n) => {
          const moved = addLocalDays(d, n);
          expect(daysBetween(d, moved)).toBe(n);
          expect(addLocalDays(moved, -n)).toBe(d);
          expect(localDateKey(atLocalTime(moved, 12))).toBe(moved);
        }),
        RUNS,
      );
    });

    it("names the part of the day from the local hour", () => {
      fc.assert(
        fc.property(instant, (t) => {
          const h = new Date(t).getHours();
          const expected = h < 6 ? "small-hours" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
          expect(partOfDay(t)).toBe(expected);
          // The small hours are exactly the part of the store day after midnight.
          expect(partOfDay(t) === "small-hours").toBe(storeDayKey(t) !== localDateKey(t));
        }),
        RUNS,
      );
    });

    it("gives the store day of an instant", () => {
      fc.assert(
        fc.property(instant, (t) => {
          const key = storeDayKey(t);
          const hour = new Date(t).getHours();
          expect(key).toBe(hour < 6 ? addLocalDays(localDateKey(t), -1) : localDateKey(t));
        }),
        RUNS,
      );
    });
  });
});
