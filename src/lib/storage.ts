/**
 * localStorage persistence. One key per concern, all prefixed "ahv:", each
 * value versioned as { v: 1, ... }. Corrupt or unknown values are dropped and
 * treated as absent, so a bad value sends the visitor to the counter instead
 * of crashing the store.
 */
import { EMPTY_STATE, MEMBER_NUMBER, type LateRecord, type Member, type Rental, type StoreState } from "./state";

export const PREFIX = "ahv:";
export const KEYS = {
  member: `${PREFIX}member`,
  rental: `${PREFIX}rental`,
  offset: `${PREFIX}demo-offset`,
  sound: `${PREFIX}sound`,
  machine: `${PREFIX}machine`,
} as const;

const VERSION = 1;

/** The subset of the Web Storage API we use. */
export interface KeyValueStore {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
  };
}

/**
 * localStorage if it works (it can throw in private modes or when storage is
 * disabled), otherwise an in-memory store. `persistent` tells the UI whether
 * to warn that the card won't be kept.
 */
export function openStore(): { store: KeyValueStore; persistent: boolean } {
  try {
    const ls = window.localStorage;
    const probe = `${PREFIX}probe`;
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return { store: ls, persistent: true };
  } catch {
    return { store: memoryStore(), persistent: false };
  }
}

// ---------------------------------------------------------------------------
// Shape checks

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === "boolean";

function isLateRecord(v: unknown): v is LateRecord {
  return isObj(v) && isStr(v.rentalId) && isStr(v.filmId) && isTime(v.dueAt) && isTime(v.detectedAt);
}

function asMember(v: Obj): Member | null {
  if (!isStr(v.name) || !isStr(v.number) || !MEMBER_NUMBER.test(v.number) || !isTime(v.joinedAt)) return null;
  if (!Array.isArray(v.lateHistory) || !v.lateHistory.every(isLateRecord)) return null;
  return { name: v.name, number: v.number, joinedAt: v.joinedAt, lateHistory: v.lateHistory };
}

function asRental(v: Obj): Rental | null {
  if (!isStr(v.rentalId) || !isStr(v.filmId) || !isTime(v.rentedAt) || !isTime(v.dueAt)) return null;
  if (!isBool(v.lateRecorded) || !isBool(v.cursedWatched)) return null;
  // Added later: rentals saved before it existed load as not rewound.
  if (v.cursedRewound !== undefined && !isBool(v.cursedRewound)) return null;
  return {
    rentalId: v.rentalId,
    filmId: v.filmId,
    rentedAt: v.rentedAt,
    dueAt: v.dueAt,
    lateRecorded: v.lateRecorded,
    cursedWatched: v.cursedWatched,
    cursedRewound: v.cursedRewound === true,
  };
}

function asOffset(v: Obj): number | null {
  return isTime(v.offsetMs) ? v.offsetMs : null;
}

/** Reads one versioned key. Removes it if it can't be used. */
function read<T>(store: KeyValueStore, key: string, parse: (v: Obj) => T | null): T | null {
  const text = store.getItem(key);
  if (text === null) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (isObj(value) && value.v === VERSION) {
      const parsed = parse(value);
      if (parsed !== null) return parsed;
    }
  } catch {
    // fall through
  }
  store.removeItem(key);
  return null;
}

function write(store: KeyValueStore, key: string, value: object | null): void {
  if (value === null) store.removeItem(key);
  else store.setItem(key, JSON.stringify({ v: VERSION, ...value }));
}

// ---------------------------------------------------------------------------

export function loadState(store: KeyValueStore): StoreState {
  const member = read(store, KEYS.member, asMember);
  const offsetMs = read(store, KEYS.offset, asOffset) ?? 0;
  // A rental without a member is leftover data; drop it.
  if (!member) {
    store.removeItem(KEYS.rental);
    return { ...EMPTY_STATE, offsetMs };
  }
  return { member, rental: read(store, KEYS.rental, asRental), offsetMs };
}

export function saveState(store: KeyValueStore, state: StoreState): void {
  write(store, KEYS.member, state.member);
  write(store, KEYS.rental, state.rental);
  write(store, KEYS.offset, state.offsetMs === 0 ? null : { offsetMs: state.offsetMs });
}

/** Removes every After Hours Video key, including any from older versions. */
export function clearAll(store: KeyValueStore): void {
  const ours: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(PREFIX)) ours.push(key);
  }
  ours.forEach((key) => store.removeItem(key));
}

// ---------------------------------------------------------------------------
// Sound preference. Off by default, so the key only exists while sound is on.

export function loadSoundOn(store: KeyValueStore): boolean {
  return read(store, KEYS.sound, (v) => (v.on === true ? true : null)) ?? false;
}

export function saveSoundOn(store: KeyValueStore, on: boolean): void {
  write(store, KEYS.sound, on ? { on: true } : null);
}

// ---------------------------------------------------------------------------
// Answering machine: which messages have been played. Cleared by "Tear up card" with everything else.

export function loadHeard(store: KeyValueStore): string[] {
  return (
    read(store, KEYS.machine, (v) =>
      Array.isArray(v.heard) && v.heard.every((x) => typeof x === "string") ? (v.heard as string[]) : null,
    ) ?? []
  );
}

export function saveHeard(store: KeyValueStore, heard: readonly string[]): void {
  // Only the most recent ids matter; keep the key small.
  write(store, KEYS.machine, heard.length ? { heard: [...heard].slice(-40) } : null);
}
