"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { filmById } from "@/lib/catalogue";
import { randomMemberNumber, randomRentalId } from "@/lib/ids";
import {
  EMPTY_STATE,
  canRent,
  canReturn,
  isCursed,
  normaliseName,
  reducer as storeReducer,
  shelvesLocked,
  type Action as StoreAction,
  type Blocked,
  type StoreState,
} from "@/lib/state";
import { PREFIX, clearAll, loadState, openStore, saveState, type KeyValueStore } from "@/lib/storage";
import { storeNow, type Ms } from "@/lib/time";

const TICK_MS = 1_000;

// ---------------------------------------------------------------------------
// Provider state: the store state plus the last real time we saw.
// Every action carries the real time at dispatch, and after every action the
// late check runs at the resulting store time, so a demo jump past the due
// time curses the tape immediately rather than on the next tick.

interface ProviderState {
  ready: boolean;
  persistent: boolean;
  realNow: Ms;
  store: StoreState;
}

type ProviderAction =
  | { type: "hydrate"; store: StoreState; persistent: boolean; realNow: Ms }
  | { type: "tick"; realNow: Ms }
  | { type: "store"; realNow: Ms; action: DistributiveOmit<StoreAction, "now"> };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function withNow(action: DistributiveOmit<StoreAction, "now">, now: Ms): StoreAction {
  return { ...action, now } as StoreAction;
}

function providerReducer(state: ProviderState, action: ProviderAction): ProviderState {
  let store = state.store;
  let { ready, persistent } = state;

  switch (action.type) {
    case "hydrate":
      ({ store, persistent } = action);
      ready = true;
      break;
    case "tick":
      break;
    case "store":
      store = storeReducer(store, withNow(action.action, storeNow(action.realNow, store.offsetMs)));
      break;
  }

  store = storeReducer(store, { type: "checkLate", now: storeNow(action.realNow, store.offsetMs) });
  return { ready, persistent, realNow: action.realNow, store };
}

const INITIAL: ProviderState = { ready: false, persistent: true, realNow: 0, store: EMPTY_STATE };

// ---------------------------------------------------------------------------

export interface StoreContextValue {
  /** False until localStorage has been read on the client. */
  ready: boolean;
  /** False when localStorage is unavailable and the card lives in memory only. */
  persistent: boolean;
  state: StoreState;
  /** The store clock: real time plus the demo offset. */
  now: Ms;
  /** The current rental is showing the cursed tape. */
  cursed: boolean;
  /** A cursed tape is out and not yet watched to the end: nothing can be rented. */
  locked: boolean;
  /** Returns false if the name is not 1 to 24 characters after trimming. */
  join(name: string): boolean;
  rent(filmId: string): Blocked<"no-member" | "shelves-locked" | "tape-out" | "unknown-film">;
  finishCursed(): void;
  /**
   * The member left the page part-way through the cursed tape. Saved at once,
   * not after the next render, because this runs while the page is unloading.
   */
  leaveCursed(): void;
  /** The cursed tape is playing again after a rewind. */
  startCursed(): void;
  returnTape(): Blocked<"no-rental" | "cursed-unwatched">;
  setOffset(offsetMs: Ms): void;
  tearUp(): void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [{ ready, persistent, realNow, store }, dispatch] = useReducer(providerReducer, INITIAL);
  const backend = useRef<KeyValueStore | null>(null);
  const latest = useRef(store);
  useEffect(() => {
    latest.current = store;
  }, [store]);

  // Read localStorage once on the client, and again if another tab changes it.
  useEffect(() => {
    const opened = openStore();
    backend.current = opened.store;
    const hydrate = () =>
      dispatch({ type: "hydrate", store: loadState(opened.store), persistent: opened.persistent, realNow: Date.now() });
    hydrate();

    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith(PREFIX)) hydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // The 1 s store clock. Background tabs throttle timers, so tick on return too.
  useEffect(() => {
    const tick = () => dispatch({ type: "tick", realNow: Date.now() });
    const id = window.setInterval(tick, TICK_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Persist after every change. Skipped until hydrated so we never overwrite saved state with defaults.
  useEffect(() => {
    if (ready && backend.current) saveState(backend.current, store);
  }, [ready, store]);

  const send = useCallback(
    (action: DistributiveOmit<StoreAction, "now">) => dispatch({ type: "store", realNow: Date.now(), action }),
    [],
  );

  const now = storeNow(realNow, store.offsetMs);

  const join = useCallback(
    (name: string) => {
      if (!normaliseName(name)) return false;
      send({ type: "join", name, number: randomMemberNumber() });
      return true;
    },
    [send],
  );

  const rent = useCallback(
    (filmId: string): Blocked<"no-member" | "shelves-locked" | "tape-out" | "unknown-film"> => {
      if (!filmById(filmId)) return { ok: false, reason: "unknown-film" };
      const allowed = canRent(store, storeNow(Date.now(), store.offsetMs));
      if (allowed.ok) send({ type: "rent", filmId, rentalId: randomRentalId() });
      return allowed;
    },
    [send, store],
  );

  const returnTape = useCallback((): Blocked<"no-rental" | "cursed-unwatched"> => {
    const allowed = canReturn(store, storeNow(Date.now(), store.offsetMs));
    if (allowed.ok) send({ type: "return" });
    return allowed;
  }, [send, store]);

  const finishCursed = useCallback(() => send({ type: "finishCursed" }), [send]);
  const leaveCursed = useCallback(() => {
    const next = storeReducer(latest.current, { type: "leaveCursed" });
    if (next === latest.current) return;
    latest.current = next;
    if (backend.current) saveState(backend.current, next);
    send({ type: "leaveCursed" });
  }, [send]);
  const startCursed = useCallback(() => send({ type: "startCursed" }), [send]);
  const setOffset = useCallback((offsetMs: Ms) => send({ type: "setOffset", offsetMs }), [send]);

  const tearUp = useCallback(() => {
    if (backend.current) clearAll(backend.current);
    send({ type: "tearUp" });
  }, [send]);

  const value = useMemo<StoreContextValue>(
    () => ({
      ready,
      persistent,
      state: store,
      now,
      cursed: store.rental ? isCursed(store.rental, now) : false,
      locked: shelvesLocked(store, now),
      join,
      rent,
      finishCursed,
      leaveCursed,
      startCursed,
      returnTape,
      setOffset,
      tearUp,
    }),
    [ready, persistent, store, now, join, rent, finishCursed, leaveCursed, startCursed, returnTape, setOffset, tearUp],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside <StoreProvider>");
  return value;
}

/**
 * Renders a neutral frame until stored state has loaded, so the server render
 * and the first client render match and nobody sees the counter flash.
 */
export function StoreGate({ children }: { children: ReactNode }) {
  const { ready } = useStore();
  if (!ready) {
    return (
      <div role="status" className="flex flex-1 items-center justify-center p-8 tracking-[0.3em] uppercase">
        Tracking...
      </div>
    );
  }
  return <>{children}</>;
}
