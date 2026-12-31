import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LAST_CALL_BEFORE_DUE, MORNING_BEFORE_DUE, machineMessages } from "./messages";
import { EMPTY_STATE, reducer, type StoreState } from "./state";
import { HOUR, dueTime, isLate, type Ms } from "./time";

const RUNS = { numRuns: 300 };
const T0 = new Date(2026, 11, 3, 21, 0).getTime();
const title = () => "Carnival of Souls";
const instant = fc.integer({ min: T0 - 2 * 24 * HOUR, max: T0 + 4 * 24 * HOUR });

function rentedAt(t: Ms): StoreState {
  const joined = reducer(EMPTY_STATE, { type: "join", name: "Alex", number: "0013-1998", now: t });
  return reducer(joined, { type: "rent", filmId: "carnival-of-souls", rentalId: "r1", now: t });
}

describe("answering machine", () => {
  it("is silent with no tape out", () => {
    expect(machineMessages(EMPTY_STATE, T0, title)).toEqual([]);
    const joined = reducer(EMPTY_STATE, { type: "join", name: "Alex", number: "0013-1998", now: T0 });
    expect(machineMessages(joined, T0 + 50 * HOUR, title)).toEqual([]);
  });

  it("25. only plays messages already left, oldest first, never two of a kind", () => {
    fc.assert(
      fc.property(instant, instant, (rent, now) => {
        const s = rentedAt(rent);
        const msgs = machineMessages(s, now, title);
        for (const m of msgs) expect(m.at).toBeLessThanOrEqual(now);
        for (let i = 1; i < msgs.length; i++) expect(msgs[i].at).toBeGreaterThanOrEqual(msgs[i - 1].at);
        expect(new Set(msgs.map((m) => m.kind)).size).toBe(msgs.length);
        expect(new Set(msgs.map((m) => m.id)).size).toBe(msgs.length);
      }),
      RUNS,
    );
  });

  it("25. messages pile up as the store clock moves on", () => {
    fc.assert(
      fc.property(instant, instant, fc.integer({ min: 0, max: 48 * HOUR }), (rent, a, step) => {
        const s = rentedAt(rent);
        const before = machineMessages(s, a, title).map((m) => m.id);
        const after = new Set(machineMessages(s, a + step, title).map((m) => m.id));
        for (const id of before) expect(after.has(id)).toBe(true);
      }),
      RUNS,
    );
  });

  it("26. the reminder at 09:00 and the last call at 11:45 on the due day, then the late calls once late", () => {
    const s = rentedAt(T0);
    const due = dueTime(T0);
    const kinds = (t: Ms) => machineMessages(s, t, title).map((m) => m.kind);
    expect(kinds(T0)).toEqual(["confirm"]);
    expect(kinds(due - MORNING_BEFORE_DUE)).toEqual(["confirm", "morning"]);
    expect(kinds(due - LAST_CALL_BEFORE_DUE)).toEqual(["confirm", "morning", "last-call"]);
    expect(kinds(due)).toEqual(["confirm", "morning", "last-call"]);
    expect(kinds(due + 1)).toEqual(["confirm", "morning", "last-call", "late"]);
    expect(kinds(due + HOUR)).toEqual(["confirm", "morning", "last-call", "late", "late-again"]);
    expect(machineMessages(s, due + HOUR, title).at(-1)?.text).toContain("isn't Carnival of Souls any more");
  });

  it("26. late calls come exactly when the tape is late", () => {
    fc.assert(
      fc.property(instant, instant, (rent, now) => {
        const s = rentedAt(rent);
        const late = machineMessages(s, now, title).some((m) => m.kind === "late");
        expect(late).toBe(isLate(s.rental!.dueAt, now));
      }),
      RUNS,
    );
  });
});
