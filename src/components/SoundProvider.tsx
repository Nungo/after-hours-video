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
 * Store sound: an ambience loop and two tape effects. Off by default.
 *
 * Files live in /public/media/audio/ and are supplied separately, so every
 * failure (missing file, unsupported format, autoplay blocked) is silent.
 * Nothing is requested from the network until sound is turned on.
 */

const BASE = "/media/audio";
const AMBIENCE_VOLUME = 0.22;
const EFFECT_VOLUME = 0.6;

export type Effect = "tape-in" | "tape-out";

interface SoundContextValue {
  enabled: boolean;
  toggle(): void;
  /** Turns sound off and forgets the preference (used by "Tear up card"). */
  reset(): void;
  play(effect: Effect): void;
  /**
   * Silences the ambience while a film or broadcast plays. Returns a release
   * function; ambience resumes once every holder has released.
   */
  holdAmbience(): () => void;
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
  const ambience = useRef<HTMLAudioElement | null>(null);
  const effects = useRef<Partial<Record<Effect, HTMLAudioElement>>>({});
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
      if (holds > 0 || document.visibilityState !== "visible" || missing.current.has("ambience")) el.pause();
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
  }, [enabled, holds, load]);

  // Stop everything when the provider unmounts.
  useEffect(() => () => ambience.current?.pause(), []);

  const toggle = useCallback(() => writePreference(!enabled), [enabled]);
  const reset = useCallback(() => writePreference(false), []);

  const play = useCallback(
    (effect: Effect) => {
      if (!enabled) return;
      effects.current[effect] ??= load(effect) ?? undefined;
      const el = effects.current[effect];
      if (!el || missing.current.has(effect)) return;
      el.volume = EFFECT_VOLUME;
      el.currentTime = 0;
      quietly(el.play());
    },
    [enabled, load],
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

  const value = useMemo(() => ({ enabled, toggle, reset, play, holdAmbience }), [enabled, toggle, reset, play, holdAmbience]);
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
