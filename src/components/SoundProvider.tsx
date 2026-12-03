"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { KEYS, loadSoundOn, openStore, saveSoundOn } from "@/lib/storage";

/**
 * Store sound, off by default: the store ambience loop, one-shot effects
 * (tape in, tape out, the door bell) and scene loops (TV static on Channel 13
 * while off air, a music box under the cursed tape).
 *
 * Files live in /public/media/audio/, so every failure (missing file,
 * unsupported format, autoplay blocked) is silent. Nothing is requested from
 * the network until sound is turned on, and a scene loop's file is only
 * requested once that scene is first shown with sound on.
 */

const BASE = "/media/audio";
/*
 * Volumes, set against the files as supplied (RMS measured while sounding):
 * ambience -17 dB, static -16.5 dB, music box -31.6 dB, door bell -14.8 dB,
 * tape in -24 dB, tape out -32.6 dB. The beds stay at 25-35% so they sit under
 * the films: the static is the harshest, so it gets the bottom of the range,
 * and the music box is 15 dB quieter as recorded, so it gets the top. The
 * door bell and tape sounds play at 60%.
 */
const AMBIENCE_VOLUME = 0.3;

export type Effect = "tape-in" | "tape-out" | "door-bell";
export type Loop = "tv-static" | "music-box";

const EFFECT_VOLUME: Record<Effect, number> = { "tape-in": 0.6, "tape-out": 0.6, "door-bell": 0.6 };
/** Scene loops sit under the picture, so they are quiet. */
const LOOP_VOLUME: Record<Loop, number> = { "tv-static": 0.25, "music-box": 0.35 };
const LOOPS: readonly Loop[] = ["tv-static", "music-box"];
const NO_LOOPS: Record<Loop, number> = { "tv-static": 0, "music-box": 0 };
const DOOR_BELL_RETRY_MS = 15_000;

/** Whether the door bell has rung this page load. Tearing up the card resets it, so a new member hears it. */
let rungThisVisit = false;

interface SoundContextValue {
  enabled: boolean;
  toggle(): void;
  /** Turns sound off and forgets the preference (used by "Tear up card"). */
  reset(): void;
  /**
   * Plays a one-shot effect. With `retryWithinMs`, if the browser blocks it
   * (no click or key press yet on a fresh page load), it plays on the first
   * click or key press within that window instead, or not at all.
   */
  play(effect: Effect, opts?: { retryWithinMs?: number }): void;
  /**
   * Silences the ambience while a film or broadcast plays. Returns a release
   * function; ambience resumes once every holder has released.
   */
  holdAmbience(): () => void;
  /**
   * Plays a scene loop until the returned release function is called. The
   * store ambience pauses while any scene loop is held, so the two don't mix.
   */
  holdLoop(loop: Loop): () => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

// The preference lives in localStorage; React reads it as an external store,
// so every tab and every component agrees on it.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KEYS.sound) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

let memoryPreference = false;

function readPreference(): boolean {
  try {
    return loadSoundOn(window.localStorage);
  } catch {
    return memoryPreference;
  }
}

function writePreference(on: boolean) {
  memoryPreference = on;
  saveSoundOn(openStore().store, on);
  listeners.forEach((l) => l());
}

function quietly(promise: Promise<void> | undefined) {
  promise?.catch(() => {});
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const enabled = useSyncExternalStore(subscribe, readPreference, () => false);
  const [holds, setHolds] = useState(0);
  const [loopHolds, setLoopHolds] = useState(NO_LOOPS);
  const ambience = useRef<HTMLAudioElement | null>(null);
  const effects = useRef<Partial<Record<Effect, HTMLAudioElement>>>({});
  const loops = useRef<Partial<Record<Loop, HTMLAudioElement>>>({});
  const ambienceHeld = holds > 0 || LOOPS.some((l) => loopHolds[l] > 0);
  const missing = useRef(new Set<string>());

  const load = useCallback((name: string, loop = false): HTMLAudioElement | null => {
    if (missing.current.has(name)) return null;
    const el = new Audio(`${BASE}/${name}.mp3`);
    el.loop = loop;
    el.preload = "auto";
    el.addEventListener("error", () => missing.current.add(name), { once: true });
    return el;
  }, []);

  // Ambience: plays while enabled, not held by a film, and the tab is visible.
  useEffect(() => {
    if (!enabled) {
      ambience.current?.pause();
      return;
    }
    ambience.current ??= load("ambience", true);
    const el = ambience.current;
    if (!el) return;
    el.volume = AMBIENCE_VOLUME;

    const sync = () => {
      if (ambienceHeld || document.visibilityState !== "visible" || missing.current.has("ambience")) el.pause();
      else quietly(el.play());
    };
    // After a reload the browser may block audio until the visitor interacts.
    const onFirstGesture = () => sync();
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pointerdown", onFirstGesture, { once: true });
    window.addEventListener("keydown", onFirstGesture, { once: true });
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, [enabled, ambienceHeld, load]);

  // Scene loops: each plays while it is held, sound is on and the tab is visible.
  useEffect(() => {
    const els = loops.current;
    if (!enabled) {
      LOOPS.forEach((l) => els[l]?.pause());
      return;
    }
    for (const l of LOOPS) if (loopHolds[l] > 0) els[l] ??= load(l, true) ?? undefined;

    const sync = () => {
      for (const l of LOOPS) {
        const el = els[l];
        if (!el) continue;
        if (loopHolds[l] > 0 && document.visibilityState === "visible" && !missing.current.has(l)) {
          el.volume = LOOP_VOLUME[l];
          quietly(el.play());
        } else {
          el.pause();
        }
      }
    };
    const onFirstGesture = () => sync();
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pointerdown", onFirstGesture, { once: true });
    window.addEventListener("keydown", onFirstGesture, { once: true });
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, [enabled, loopHolds, load]);

  // Stop everything when the provider unmounts.
  useEffect(() => {
    const els = loops.current;
    return () => {
      ambience.current?.pause();
      LOOPS.forEach((l) => els[l]?.pause());
    };
  }, []);

  const toggle = useCallback(() => writePreference(!enabled), [enabled]);
  const reset = useCallback(() => {
    rungThisVisit = false;
    writePreference(false);
  }, []);

  const play = useCallback(
    (effect: Effect, opts?: { retryWithinMs?: number }) => {
      // Read the stored preference, not the render snapshot: an effect can fire
      // from a mount effect before hydration has picked up the saved value.
      if (!readPreference()) return;
      effects.current[effect] ??= load(effect) ?? undefined;
      const el = effects.current[effect];
      if (!el || missing.current.has(effect)) return;
      el.volume = EFFECT_VOLUME[effect];
      el.currentTime = 0;
      const attempt = el.play();
      const within = opts?.retryWithinMs;
      if (!within) return quietly(attempt);
      attempt?.catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === "NotAllowedError")) return;
        const deadline = Date.now() + within;
        const retry = () => {
          window.removeEventListener("pointerdown", retry);
          window.removeEventListener("keydown", retry);
          if (Date.now() <= deadline && readPreference() && !missing.current.has(effect)) quietly(el.play());
        };
        window.addEventListener("pointerdown", retry, { once: true });
        window.addEventListener("keydown", retry, { once: true });
        window.setTimeout(() => {
          window.removeEventListener("pointerdown", retry);
          window.removeEventListener("keydown", retry);
        }, within);
      });
    },
    [load],
  );

  const holdAmbience = useCallback(() => {
    setHolds((n) => n + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setHolds((n) => n - 1);
    };
  }, []);

  const holdLoop = useCallback((loop: Loop) => {
    setLoopHolds((h) => ({ ...h, [loop]: h[loop] + 1 }));
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setLoopHolds((h) => ({ ...h, [loop]: h[loop] - 1 }));
    };
  }, []);

  const value = useMemo(
    () => ({ enabled, toggle, reset, play, holdAmbience, holdLoop }),
    [enabled, toggle, reset, play, holdAmbience, holdLoop],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  const value = useContext(SoundContext);
  if (!value) throw new Error("useSound must be used inside <SoundProvider>");
  return value;
}

/** Holds the ambience for as long as `active` is true. */
export function useAmbienceHold(active: boolean) {
  const { holdAmbience } = useSound();
  useEffect(() => (active ? holdAmbience() : undefined), [active, holdAmbience]);
}

/** Plays a scene loop for as long as `active` is true. */
export function useSoundLoop(loop: Loop, active: boolean) {
  const { holdLoop } = useSound();
  useEffect(() => (active ? holdLoop(loop) : undefined), [loop, active, holdLoop]);
}

/**
 * The door bell rings once per visit, when the member steps inside: straight
 * after joining, or on the first look at the shelves after the page loads.
 * Moving between pages inside the store doesn't ring it again.
 */

export function useDoorBell() {
  const { play } = useSound();
  return useCallback(() => {
    if (rungThisVisit) return;
    rungThisVisit = true;
    play("door-bell", { retryWithinMs: DOOR_BELL_RETRY_MS });
  }, [play]);
}

/** The header toggle. A real button with a pressed state, so it works by keyboard and screen reader. */
export function SoundToggle() {
  const { enabled, toggle } = useSound();
  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={toggle}
      className={`btn px-2 py-0 text-sm md:px-3 md:py-0.5 md:text-base ${enabled ? "btn-primary" : ""}`}
    >
      Sound: {enabled ? "on" : "off"}
    </button>
  );
}
