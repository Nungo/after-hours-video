/**
 * Store state and its rules, as a pure reducer.
 *
 * Random values (member number, rental id) and "now" are passed in by the
 * caller, so every transition is deterministic and testable.
 */
import { dueTime, isLate, type Ms } from "./time";

export interface LateRecord {
  rentalId: string;
  filmId: string;
  dueAt: Ms;
  detectedAt: Ms;
}

export interface Member {
  name: string;
  /** "NNNN-NNNN". Set once, never changes. */
  number: string;
  joinedAt: Ms;
  lateHistory: LateRecord[];
}

export interface Rental {
  rentalId: string;
  filmId: string;
  rentedAt: Ms;
  dueAt: Ms;
  /** Set once the rental is detected as late. Keeps it cursed even if the clock moves back. */
  lateRecorded: boolean;
  /** The cursed tape has been watched to the end, so it can be returned. */
  cursedWatched: boolean;
  /**
   * The member left the page part-way through the cursed tape, so it was
   * rewound to 0:00. Shows "Be kind. Rewind." until it is played again.
   */
  cursedRewound: boolean;
}

export interface StoreState {
  member: Member | null;
  rental: Rental | null;
  /** Demo clock offset in ms. 0 means real time. */
  offsetMs: Ms;
}

export type Action =
  | { type: "join"; name: string; number: string; now: Ms }
  | { type: "rent"; filmId: string; rentalId: string; now: Ms }
  | { type: "checkLate"; now: Ms }
  | { type: "finishCursed" }
  /** Left the page part-way through the cursed tape: progress is lost and the tape is rewound. */
  | { type: "leaveCursed" }
  /** The cursed tape started playing again after a rewind. */
  | { type: "startCursed" }
  | { type: "return"; now: Ms }
  | { type: "setOffset"; offsetMs: Ms }
  | { type: "tearUp" };

export const EMPTY_STATE: StoreState = { member: null, rental: null, offsetMs: 0 };

export const NAME_MAX_LENGTH = 24;
export const MEMBER_NUMBER = /^\d{4}-\d{4}$/;

/** Trims and collapses spaces. Returns null unless the result is 1 to 24 characters. */
export function normaliseName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  const length = [...name].length;
  return length >= 1 && length <= NAME_MAX_LENGTH ? name : null;
}

/** The rental shows the cursed tape: already recorded late, or past due right now. */
export function isCursed(rental: Rental, now: Ms): boolean {
  return rental.lateRecorded || isLate(rental.dueAt, now);
}

export type Blocked<R extends string> = { ok: true } | { ok: false; reason: R };

/**
 * The shelves are locked while a cursed tape is out and hasn't been watched
 * to the end. Tearing up the card is the only other way out.
 */
export function shelvesLocked(state: StoreState, now: Ms): boolean {
  const { rental } = state;
  return rental !== null && isCursed(rental, now) && !rental.cursedWatched;
}

export function canRent(state: StoreState, now: Ms): Blocked<"no-member" | "shelves-locked" | "tape-out"> {
  if (!state.member) return { ok: false, reason: "no-member" };
  if (shelvesLocked(state, now)) return { ok: false, reason: "shelves-locked" };
  if (state.rental) return { ok: false, reason: "tape-out" };
  return { ok: true };
}

export function canReturn(state: StoreState, now: Ms): Blocked<"no-rental" | "cursed-unwatched"> {
  if (!state.rental) return { ok: false, reason: "no-rental" };
  if (isCursed(state.rental, now) && !state.rental.cursedWatched) {
    return { ok: false, reason: "cursed-unwatched" };
  }
  return { ok: true };
}

/** Rejected actions return the same state object, so callers can tell nothing changed. */
export function reducer(state: StoreState, action: Action): StoreState {
  switch (action.type) {
    case "join": {
      const name = normaliseName(action.name);
      if (state.member || !name || !MEMBER_NUMBER.test(action.number)) return state;
      return {
        ...state,
        member: { name, number: action.number, joinedAt: action.now, lateHistory: [] },
      };
    }

    case "rent": {
      if (!canRent(state, action.now).ok) return state;
      return {
        ...state,
        rental: {
          rentalId: action.rentalId,
          filmId: action.filmId,
          rentedAt: action.now,
          dueAt: dueTime(action.now),
          lateRecorded: false,
          cursedWatched: false,
          cursedRewound: false,
        },
      };
    }

    case "checkLate": {
      const { member, rental } = state;
      if (!member || !rental || rental.lateRecorded || !isLate(rental.dueAt, action.now)) return state;
      const record: LateRecord = {
        rentalId: rental.rentalId,
        filmId: rental.filmId,
        dueAt: rental.dueAt,
        detectedAt: action.now,
      };
      return {
        ...state,
        member: { ...member, lateHistory: [...member.lateHistory, record] },
        rental: { ...rental, lateRecorded: true },
      };
    }

    case "finishCursed": {
      const { rental } = state;
      if (!rental || !rental.lateRecorded || rental.cursedWatched) return state;
      return { ...state, rental: { ...rental, cursedWatched: true, cursedRewound: false } };
    }

    case "leaveCursed": {
      const { rental } = state;
      if (!rental || !rental.lateRecorded || rental.cursedWatched || rental.cursedRewound) return state;
      return { ...state, rental: { ...rental, cursedRewound: true } };
    }

    case "startCursed": {
      const { rental } = state;
      if (!rental || !rental.cursedRewound) return state;
      return { ...state, rental: { ...rental, cursedRewound: false } };
    }

    case "return": {
      if (!canReturn(state, action.now).ok) return state;
      return { ...state, rental: null };
    }

    case "setOffset": {
      if (!Number.isFinite(action.offsetMs) || action.offsetMs === state.offsetMs) return state;
      return { ...state, offsetMs: action.offsetMs };
    }

    case "tearUp":
      return EMPTY_STATE;
  }
}
