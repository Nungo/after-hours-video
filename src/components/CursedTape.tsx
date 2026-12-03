"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cursedTape, filmById } from "@/lib/catalogue";
import { formatDueShort, formatTapePosition } from "@/lib/format";
import type { Member, Rental } from "@/lib/state";
import { cueAt, fillCues, parseVtt, type Cue } from "@/lib/vtt";
import { useAmbienceHold, useSound, useSoundLoop } from "./SoundProvider";
import { DeckGlyph } from "./DeckGlyph";
import { Static } from "./Static";
import { useStore } from "./StoreProvider";
import { FullscreenButton } from "./FullscreenButton";
import { useDeckKeys } from "./useDeckKeys";
import { useFullscreen } from "./useFullscreen";

const TICK_MS = 100;

/**
 * The late fee. A short tape (under 45 s) that has to be watched to the end
 * before it can be returned: play and pause only, no seeking, captions always
 * on. Time only counts while it is playing and the tab is visible. The
 * placeholder has no footage, so the picture is drawn here; when the
 * catalogue gives a `src`, that footage plays under the same captions.
 */
export function CursedTape({ member, rental }: { member: Member; rental: Rental }) {
  const tape = cursedTape();
  const { finishCursed } = useStore();
  const { play: playSound } = useSound();
  const lateTitle = filmById(rental.filmId)?.title ?? "your tape";
  const duration = tape.durationSec;

  const [cues, setCues] = useState<Cue[]>([]);
  const [elapsed, setElapsed] = useState(rental.cursedWatched ? duration : 0);
  const [playing, setPlaying] = useState(false);
  const [inserted, setInserted] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const tvRef = useRef<HTMLDivElement>(null);
  const tv = useFullscreen(tvRef);
  const elapsedRef = useRef(elapsed);
  const finished = elapsed >= duration;

  /** Moves the tape position; reaching the end stops it and unlocks the return, once. */
  const advanceTo = useRef<(t: number) => void>(() => {});
  useEffect(() => {
    advanceTo.current = (t: number) => {
      const next = Math.min(duration, t);
      elapsedRef.current = next;
      setElapsed(next);
      if (next >= duration) {
        setPlaying(false);
        if (!rental.cursedWatched) finishCursed();
      }
    };
  });

  useAmbienceHold(playing);
  // A music box plays quietly under the tape while it runs.
  useSoundLoop("music-box", playing);

  useEffect(() => {
    const controller = new AbortController();
    fetch(tape.captions, { signal: controller.signal })
      .then((r) => (r.ok ? r.text() : ""))
      .then((text) => setCues(fillCues(parseVtt(text), { name: member.name, title: lateTitle })))
      .catch(() => {});
    return () => controller.abort();
  }, [tape.captions, member.name, lateTitle]);

  // The watch timer, for the drawn placeholder. Real footage reports its own time.
  useEffect(() => {
    if (!playing || tape.src) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const t = performance.now();
      const delta = t - last;
      last = t;
      if (document.visibilityState !== "visible") return;
      advanceTo.current(elapsedRef.current + delta / 1000);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [playing, tape.src]);

  // Hidden tab: footage pauses too, so leaving doesn't count as watching.
  useEffect(() => {
    if (!tape.src) return;
    const onHide = () => {
      if (document.visibilityState !== "visible") video.current?.pause();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [tape.src]);

  const toggle = useCallback(() => {
    if (finished) {
      elapsedRef.current = 0;
      setElapsed(0);
      if (video.current) video.current.currentTime = 0;
    }
    if (!inserted) {
      playSound("tape-in");
      setInserted(true);
    }
    const next = finished ? true : !playing;
    setPlaying(next);
    if (video.current) {
      if (next) video.current.play().catch(() => setPlaying(false));
      else video.current.pause();
    }
  }, [finished, inserted, playSound, playing]);

  useDeckKeys((key) => (key === "fullscreen" ? tv.toggle() : toggle()), ["toggle", "fullscreen"]);

  const cue = cueAt(cues, elapsed);
  const seconds = Math.floor(elapsed);

  return (
    <div ref={tvRef} className={tv.active ? "tv-full" : undefined}>
      <div className="crt">
        <div className="crt-screen">
          {tape.src ? (
            <video
              ref={video}
              src={tape.src}
              playsInline
              className="crt-video"
              aria-label={tape.title}
              onTimeUpdate={(e) => advanceTo.current(e.currentTarget.currentTime)}
              onEnded={() => advanceTo.current(duration)}
              onSeeking={(e) => {
                // No skipping ahead.
                if (e.currentTarget.currentTime > elapsed + 0.5) e.currentTarget.currentTime = elapsed;
              }}
            />
          ) : (
            <>
              <div className="absolute inset-0 opacity-40">
                <Static />
              </div>
              {seconds >= 4 && (
                <div className="osd absolute inset-0 z-[4] flex flex-col items-center justify-center gap-[0.4em] bg-black/55 text-center text-[clamp(1rem,2.8vw,2rem)]">
                  <span>After Hours Video</span>
                  <span>Member {member.number}</span>
                  <span>{member.name}</span>
                  <span className="mt-[0.6em] text-crt-amber">{lateTitle}</span>
                  <span>
                    Due {formatDueShort(rental.dueAt)} &middot; Returned: never
                  </span>
                </div>
              )}
            </>
          )}

          <div className="osd osd-layer flex justify-between" aria-hidden="true">
            <span className="osd-chip">
              {playing ? "Play" : finished ? "Stop" : "Pause"}{" "}
              <DeckGlyph name={playing ? "play" : finished ? "stop" : "pause"} />
            </span>
            <span className="osd-chip">{formatTapePosition(elapsed)}</span>
          </div>

          {cue && (
            <p className="caption-bar" aria-live="polite">
              {cue.text}
            </p>
          )}
        </div>
      </div>

      <div className="tv-controls mt-4 flex flex-wrap items-center gap-4">
        <button type="button" autoFocus className="btn btn-primary deck-btn" onClick={toggle} aria-keyshortcuts="Space">
          <DeckGlyph name={playing ? "pause" : "play"} />
          {playing ? "Pause" : finished ? "Watch again" : "Play"}
        </button>
        <div
          role="progressbar"
          aria-label={`${tape.title} progress`}
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={seconds}
          aria-valuetext={`${seconds} of ${duration} seconds`}
          className="h-2 min-w-40 flex-1 bg-panel-edge"
        >
          <div className="h-full bg-tube-dim" style={{ width: `${(elapsed / duration) * 100}%` }} />
        </div>
        <span className="text-muted">
          {seconds}s / {duration}s
        </span>
        <FullscreenButton active={tv.active} onClick={tv.toggle} />
      </div>
      <p className="tv-note mt-3 text-tube-dim">
        {finished || rental.cursedWatched
          ? `It's over, ${member.name}. You can bring it back now.`
          : `No rewinding. No fast-forward. Watch it to the end, ${member.name}.`}
      </p>
    </div>
  );
}
