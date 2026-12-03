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
import { LoopEngine } from "./loopEngine";

/**
 * Store sound, off by default: one-shot effects (tape in, tape out, the door
 * bell) and looping beds (the store ambience on the shop floor, TV static on
 * Channel 13 while off air, a music box under the cursed tape). Beds fade in
 * and out over 1.5 s and resume where they paused (see loopEngine.ts).
 *
 * Files live in /public/media/audio/, so every failure (missing file,
 * unsupported format, autoplay blocked) is silent. Nothing is requested from
 * the network until sound is turned on, and a bed's file is only requested
 * once its scene is first shown with sound on.
 */

const BASE = "/media/audio";
/*
 * Volumes, set against the files as supplied (RMS measured while sounding):
 * ambience -17 dB, static -16.5 dB, music box -31.6 dB, door bell -14.8 dB,
 * tape in -24 dB, tape out -32.6 dB. The ambience is a faint room tone at 15%,
 * heard only on the shop floor. The static and music box sit at 25-35% under
 * the picture: the static is the harshest, so it gets the bottom of the range,
 * and the music box is 15 dB quieter as recorded, so it gets the top. The
 * door bell and tape sounds play at 60%.
 */
const AMBIENCE_VOLUME = 0.15;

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
   * Plays a scene loop until the returned release function is called. The
   * store ambience pauses while any scene loop is held, so the two don't mix.
   */
  holdLoop(loop: Loop): () => void;
  /** Asks for the store ambience while a shop-floor page (shelves, counter) is shown. */
  wantAmbienceHere(): () => void;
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

function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

function readVisible() {
  return document.visibilityState === "visible";
}

function quietly(promise: Promise<void> | undefined) {
  promise?.catch(() => {});
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const enabled = useSyncExternalStore(subscribe, readPreference, () => false);
  const [ambienceWants, setAmbienceWants] = useState(0);
  const [loopHolds, setLoopHolds] = useState(NO_LOOPS);
  const visible = useSyncExternalStore(subscribeVisibility, readVisible, () => true);
  const effects = useRef<Partial<Record<Effect, HTMLAudioElement>>>({});
  const missing = useRef(new Set<string>());
  const engine = useRef<LoopEngine | null>(null);

  const load = useCallback((name: string): HTMLAudioElement | null => {
    if (missing.current.has(name)) return null;
    const el = new Audio(`${BASE}/${name}.mp3`);
    el.preload = "auto";
    el.addEventListener("error", () => missing.current.add(name), { once: true });
    return el;
  }, []);

  // Which beds should be audible right now. The ambience belongs to the shop
  // floor (shelves and counter); it gives way to a film or a scene loop.
  const sceneLoop = LOOPS.some((l) => loopHolds[l] > 0);
  const wantAmbience = ambienceWants > 0 && !sceneLoop;
  const wantStatic = loopHolds["tv-static"] > 0;
  const wantMusicBox = loopHolds["music-box"] > 0;

  useEffect(() => {
    if (!enabled) {
      engine.current?.stopAll();
      return;
    }
    engine.current ??= new LoopEngine(
      (name) => `${BASE}/${name}.mp3`,
      (name) => missing.current.add(name),
    );
    const e = engine.current;
    const on = (name: string, wanted: boolean) => wanted && visible && !missing.current.has(name);
    e.set("ambience", on("ambience", wantAmbience), AMBIENCE_VOLUME);
    e.set("tv-static", on("tv-static", wantStatic), LOOP_VOLUME["tv-static"]);
    e.set("music-box", on("music-box", wantMusicBox), LOOP_VOLUME["music-box"]);
  }, [enabled, visible, wantAmbience, wantStatic, wantMusicBox]);

  // Browsers may block audio after a reload until the visitor interacts;
  // keep the place for the next page load when this one goes away.
  useEffect(() => {
    if (!enabled) return;
    const retry = () => engine.current?.retryBlocked();
    const save = () => engine.current?.savePositions();
    window.addEventListener("pointerdown", retry);
    window.addEventListener("keydown", retry);
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pointerdown", retry);
      window.removeEventListener("keydown", retry);
      window.removeEventListener("pagehide", save);
    };
  }, [enabled]);

  // Stop everything when the provider unmounts.
  useEffect(() => () => engine.current?.stopAll(), []);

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

  const wantAmbienceHere = useCallback(() => {
    setAmbienceWants((n) => n + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setAmbienceWants((n) => n - 1);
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
    () => ({ enabled, toggle, reset, play, holdLoop, wantAmbienceHere }),
    [enabled, toggle, reset, play, holdLoop, wantAmbienceHere],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  const value = useContext(SoundContext);
  if (!value) throw new Error("useSound must be used inside <SoundProvider>");
  return value;
}

/** The store ambience plays on this page (the shelves and the counter only). */
export function useStoreAmbience() {
  const { wantAmbienceHere } = useSound();
  useEffect(() => wantAmbienceHere(), [wantAmbienceHere]);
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
