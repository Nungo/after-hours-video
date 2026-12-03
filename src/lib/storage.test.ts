import { describe, expect, it } from "vitest";
import { KEYS, loadState, memoryStore, saveState } from "./storage";
import { reducer, EMPTY_STATE } from "./state";

const T0 = new Date(2026, 11, 3, 21, 0).getTime();

function withRental(rental: Record<string, unknown>) {
  const store = memoryStore();
  store.setItem(KEYS.member, JSON.stringify({ v: 1, name: "Alex", number: "0013-1998", joinedAt: T0, lateHistory: [] }));
  store.setItem(KEYS.rental, JSON.stringify({ v: 1, ...rental }));
  return store;
}

const base = { rentalId: "r1", filmId: "white-zombie", rentedAt: T0, dueAt: T0 + 15 * 3_600_000, lateRecorded: true, cursedWatched: false };

describe("stored rentals", () => {
  it("loads a rental saved before the rewind flag existed as not rewound", () => {
    expect(loadState(withRental(base)).rental?.cursedRewound).toBe(false);
  });

  it("keeps the rewind flag across a reload", () => {
    const store = memoryStore();
    let s = reducer(EMPTY_STATE, { type: "join", name: "Alex", number: "0013-1998", now: T0 });
    s = reducer(s, { type: "rent", filmId: "white-zombie", rentalId: "r1", now: T0 });
    s = reducer(s, { type: "checkLate", now: T0 + 48 * 3_600_000 });
    s = reducer(s, { type: "leaveCursed" });
    saveState(store, s);
    expect(loadState(store).rental?.cursedRewound).toBe(true);
  });

  it("drops a rental whose rewind flag is the wrong type", () => {
    expect(loadState(withRental({ ...base, cursedRewound: "yes" })).rental).toBeNull();
  });
});
