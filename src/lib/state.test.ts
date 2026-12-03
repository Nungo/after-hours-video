import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  EMPTY_STATE,
  canRent,
  canReturn,
  isCursed,
  normaliseName,
  reducer,
  shelvesLocked,
  type Action,
  type StoreState,
} from "./state";
import { HOUR, dueTime, isLate, type Ms } from "./time";

const RUNS = { numRuns: 300 };
const T0 = new Date(2026, 11, 3, 21, 0).getTime();

const joined = (now: Ms = T0): StoreState =>
  reducer(EMPTY_STATE, { type: "join", name: "Alex", number: "0013-1998", now });

const rented = (now: Ms = T0): StoreState =>
  reducer(joined(now), { type: "rent", filmId: "white-zombie", rentalId: "r1", now });

const instant = fc.integer({ min: T0 - 30 * 24 * HOUR, max: T0 + 30 * 24 * HOUR });

/** Random actions over a small id space, with times that can move backwards (demo resets). */
const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.record({
    type: fc.constant("rent" as const),
    filmId: fc.constantFrom("a", "b", "c"),
    rentalId: fc.uuid(),
    now: instant,
  }),
  fc.record({ type: fc.constant("checkLate" as const), now: instant }),
  fc.constant({ type: "finishCursed" as const }),
  fc.constant({ type: "leaveCursed" as const }),
  fc.constant({ type: "startCursed" as const }),
  fc.record({ type: fc.constant("return" as const), now: instant }),
  fc.record({ type: fc.constant("setOffset" as const), offsetMs: fc.integer({ min: -48 * HOUR, max: 48 * HOUR }) }),
);

describe("membership", () => {
  it("accepts trimmed names of 1 to 24 characters", () => {
    expect(normaliseName("  Alex  ")).toBe("Alex");
    expect(normaliseName("Mary   Henry")).toBe("Mary Henry");
    expect(normaliseName("   ")).toBeNull();
    expect(normaliseName("x".repeat(24))).toBe("x".repeat(24));
    expect(normaliseName("x".repeat(25))).toBeNull();
  });

  it("creates the card once and keeps its number", () => {
    const s = joined();
    expect(s.member).toEqual({ name: "Alex", number: "0013-1998", joinedAt: T0, lateHistory: [] });
    expect(reducer(s, { type: "join", name: "Someone else", number: "9999-9999", now: T0 })).toBe(s);
    expect(reducer(EMPTY_STATE, { type: "join", name: "Alex", number: "13-1998", now: T0 })).toBe(EMPTY_STATE);
  });

  it("tear up clears everything", () => {
    const s = reducer(reducer(rented(), { type: "checkLate", now: T0 + 48 * HOUR }), {
      type: "setOffset",
      offsetMs: HOUR,
    });
    expect(reducer(s, { type: "tearUp" })).toEqual(EMPTY_STATE);
  });
});

describe("rentals", () => {
  it("needs a card to rent", () => {
    expect(canRent(EMPTY_STATE, T0)).toEqual({ ok: false, reason: "no-member" });
    expect(reducer(EMPTY_STATE, { type: "rent", filmId: "a", rentalId: "r", now: T0 })).toBe(EMPTY_STATE);
  });

  it("sets the due time from the store clock", () => {
    fc.assert(
      fc.property(instant, (now) => {
        expect(rented(now).rental?.dueAt).toBe(dueTime(now));
      }),
      RUNS,
    );
  });

  it("allows one tape at a time, whatever the action sequence", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 40 }), (actions) => {
        let s = joined();
        for (const a of actions) {
          const before = s;
          s = reducer(s, a);
          if (a.type === "rent" && before.rental) {
            expect(s).toBe(before);
            expect(canRent(before, a.now).ok).toBe(false);
          }
          // The rental only changes identity by being returned first.
          if (before.rental && s.rental) expect(s.rental.rentalId).toBe(before.rental.rentalId);
        }
      }),
      RUNS,
    );
  });

  it("returns at exactly the due time without the cursed tape", () => {
    const s = rented();
    const due = s.rental!.dueAt;
    const checked = reducer(s, { type: "checkLate", now: due });
    expect(checked).toBe(s);
    expect(canReturn(s, due)).toEqual({ ok: true });
    expect(reducer(s, { type: "return", now: due }).rental).toBeNull();
    expect(canReturn(s, due + 1)).toEqual({ ok: false, reason: "cursed-unwatched" });
  });
});

describe("late fee", () => {
  it("16. records a late return exactly once per rental", () => {
    fc.assert(
      fc.property(instant, fc.array(instant, { maxLength: 30 }), (rentAt, checks) => {
        let s = rented(rentAt);
        const due = s.rental!.dueAt;
        for (const now of checks) s = reducer(s, { type: "checkLate", now });

        const firstLate = checks.find((now) => isLate(due, now));
        const history = s.member!.lateHistory;
        if (firstLate === undefined) {
          expect(history).toEqual([]);
          expect(s.rental!.lateRecorded).toBe(false);
        } else {
          expect(history).toEqual([{ rentalId: "r1", filmId: "white-zombie", dueAt: due, detectedAt: firstLate }]);
          expect(s.rental!.lateRecorded).toBe(true);
        }
      }),
      RUNS,
    );
  });

  it("17. a cursed tape can only be returned after it is watched", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 40 }), (actions) => {
        let s = joined();
        const watched = new Set<string>();
        for (const a of actions) {
          const before = s;
          s = reducer(s, a);
          if (a.type === "finishCursed" && s.rental?.cursedWatched) watched.add(s.rental.rentalId);
          if (a.type === "return" && before.rental && !s.rental) {
            if (isCursed(before.rental, a.now)) expect(watched.has(before.rental.rentalId)).toBe(true);
          }
          if (a.type === "return" && before.rental && isCursed(before.rental, a.now) && !before.rental.cursedWatched) {
            expect(s).toBe(before);
          }
        }
      }),
      RUNS,
    );
  });

  it("17. stays cursed after the clock moves back before the due time", () => {
    fc.assert(
      fc.property(instant, fc.integer({ min: 1, max: 72 * HOUR }), fc.integer({ min: 0, max: 72 * HOUR }), (rentAt, late, back) => {
        let s = rented(rentAt);
        const due = s.rental!.dueAt;
        s = reducer(s, { type: "checkLate", now: due + late });
        s = reducer(s, { type: "setOffset", offsetMs: -back });
        const earlier = due - back;
        expect(isCursed(s.rental!, earlier)).toBe(true);
        expect(canReturn(s, earlier)).toEqual({ ok: false, reason: "cursed-unwatched" });
        expect(reducer(s, { type: "return", now: earlier })).toBe(s);

        s = reducer(s, { type: "finishCursed" });
        expect(canReturn(s, earlier)).toEqual({ ok: true });
        const returned = reducer(s, { type: "return", now: earlier });
        expect(returned.rental).toBeNull();
        expect(returned.member!.lateHistory).toHaveLength(1);
      }),
      RUNS,
    );
  });

  it("can't mark an on-time tape as watched-cursed", () => {
    const s = rented();
    expect(reducer(s, { type: "finishCursed" })).toBe(s);
  });

  it("keeps late history across rentals", () => {
    let s = rented();
    for (let i = 0; i < 3; i++) {
      const due = s.rental!.dueAt;
      s = reducer(s, { type: "checkLate", now: due + 1 });
      s = reducer(s, { type: "finishCursed" });
      s = reducer(s, { type: "return", now: due + 2 });
      s = reducer(s, { type: "rent", filmId: "a", rentalId: `r${i + 2}`, now: due + 3 });
    }
    expect(s.member!.lateHistory.map((r) => r.rentalId)).toEqual(["r1", "r2", "r3"]);
  });
});

describe("cursed tape consequences", () => {
  const late = (): StoreState => reducer(rented(), { type: "checkLate", now: T0 + 48 * HOUR });
  const lateAt = T0 + 48 * HOUR;

  it("18. locks the shelves exactly while a cursed tape is out and unwatched", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 40 }), instant, (actions, now) => {
        let s = joined();
        for (const a of actions) s = reducer(s, a);
        const expected = s.rental !== null && isCursed(s.rental, now) && !s.rental.cursedWatched;
        expect(shelvesLocked(s, now)).toBe(expected);
        if (expected) {
          expect(canRent(s, now)).toEqual({ ok: false, reason: "shelves-locked" });
          expect(reducer(s, { type: "rent", filmId: "a", rentalId: "x", now })).toBe(s);
        }
      }),
      RUNS,
    );
  });

  it("18. unlocks the shelves once the tape is watched, and renting needs the return", () => {
    const watched = reducer(late(), { type: "finishCursed" });
    expect(shelvesLocked(late(), lateAt)).toBe(true);
    expect(shelvesLocked(watched, lateAt)).toBe(false);
    expect(canRent(watched, lateAt)).toEqual({ ok: false, reason: "tape-out" });
    const back = reducer(watched, { type: "return", now: lateAt });
    expect(canRent(back, lateAt)).toEqual({ ok: true });
  });

  it("19. tearing up the card is always a way out", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 40 }), instant, (actions, now) => {
        let s = late();
        for (const a of actions) s = reducer(s, a);
        const fresh = reducer(reducer(s, { type: "tearUp" }), { type: "join", name: "Alex", number: "0013-1998", now });
        expect(shelvesLocked(fresh, now)).toBe(false);
        expect(canRent(fresh, now)).toEqual({ ok: true });
      }),
      RUNS,
    );
  });

  it("20. leaving part-way rewinds an unwatched cursed tape, and playing again clears it", () => {
    const left = reducer(late(), { type: "leaveCursed" });
    expect(left.rental?.cursedRewound).toBe(true);
    // Idempotent, and never on a watched or on-time tape.
    expect(reducer(left, { type: "leaveCursed" })).toBe(left);
    expect(reducer(rented(), { type: "leaveCursed" })).toEqual(rented());
    const watched = reducer(late(), { type: "finishCursed" });
    expect(reducer(watched, { type: "leaveCursed" })).toBe(watched);
    // Playing again clears the message; finishing also clears it.
    expect(reducer(left, { type: "startCursed" }).rental?.cursedRewound).toBe(false);
    expect(reducer(left, { type: "finishCursed" }).rental?.cursedRewound).toBe(false);
  });

  it("20. a rewind never unlocks the shelves or the return", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom<Action>({ type: "leaveCursed" }, { type: "startCursed" }), { maxLength: 20 }), (acts) => {
        let s = late();
        for (const a of acts) s = reducer(s, a);
        expect(shelvesLocked(s, lateAt)).toBe(true);
        expect(canReturn(s, lateAt)).toEqual({ ok: false, reason: "cursed-unwatched" });
      }),
      RUNS,
    );
  });
});
