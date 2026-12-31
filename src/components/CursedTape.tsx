"use client";

import { useCallback, useEffect, useId, useReducer, useRef, useState } from "react";
import { cursedTape, filmById } from "@/lib/catalogue";
import { formatDueShort, formatTapePosition } from "@/lib/format";
import type { Member, Rental } from "@/lib/state";
import { isFinished, startPlayback, stepPlayback, type CursedPlayback, type PlaybackEvent } from "@/lib/cursed";
import { cueAt, fillCues, parseVtt, type Cue } from "@/lib/vtt";
import { useAnnounce } from "./Announcer";
import { useSound, useSoundLoop } from "./SoundProvider";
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
 * on. Time only counts while it plays (rules in lib/cursed.ts). Looking away
 * pauses it; leaving the page part-way rewinds it to 0:00. The
 * placeholder has no footage, so the picture is drawn here; when the
 * catalogue gives a `src`, that footage plays under the same captions.
 */
export function CursedTape({ member, rental }: { member: Member; rental: Rental }) {
  const tape = cursedTape();
  const { finishCursed, leaveCursed, startCursed } = useStore();
  const { play: playSound } = useSound();
  const announce = useAnnounce();
  const lateTitle = filmById(rental.filmId)?.title ?? "your tape";
  const duration = tape.durationSec;

  const [cues, setCues] = useState<Cue[]>([]);
  const [pb, step] = useReducer(
    (state: CursedPlayback, event: PlaybackEvent) => stepPlayback(state, event, duration),
    undefined,
    () => startPlayback(duration, rental.cursedWatched),
  );
  const [inserted, setInserted] = useState(false);
  const noteId = useId();
  const video = useRef<HTMLVideoElement>(null);
  const tvRef = useRef<HTMLDivElement>(null);
  const tv = useFullscreen(tvRef);
  const { elapsed, playing, lookedAway } = pb;
  const finished = isFinished(pb, duration);
  const rewound = rental.cursedRewound && elapsed === 0 && !playing;

  // Latest values for the window listeners and the unmount check.
  const latest = useRef({ pb, watched: rental.cursedWatched, leaveCursed });
  useEffect(() => {
    latest.current = { pb, watched: rental.cursedWatched, leaveCursed };
  });

  // Reaching the end unlocks the return (and the shelves), once.
  useEffect(() => {
    if (finished && !rental.cursedWatched) finishCursed();
  }, [finished, rental.cursedWatched, finishCursed]);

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
      step({ type: "tick", seconds: (t - last) / 1000 });
      last = t;
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [playing, tape.src]);

  // Footage follows the playback state.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (playing) v.play().catch(() => step({ type: "pause" }));
    else v.pause();
  }, [playing]);

  // You can't look away. Hiding the tab or leaving the window pauses it, and
  // the TV says so when the member comes back.
  useEffect(() => {
    const lookAway = () => step({ type: "lookAway" });
    const onVisibility = () => {
      if (document.visibilityState !== "visible") lookAway();
      else if (latest.current.pb.lookedAway) announce(`You looked away, ${member.name}.`);
    };
    const onFocus = () => {
      if (latest.current.pb.lookedAway) announce(`You looked away, ${member.name}.`);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", lookAway);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", lookAway);
      window.removeEventListener("focus", onFocus);
    };
  }, [announce, member.name]);

  // Progress is only kept while the member stays on the page. Leaving part-way
  // (another page, a reload, closing the tab) rewinds the tape.
  useEffect(() => {
    const leave = () => {
      const { pb: now, watched, leaveCursed: rewind } = latest.current;
      if (watched || now.elapsed <= 0 || now.elapsed >= duration) return;
      rewind();
      // With cacheComponents the page can be kept in a hidden <Activity> and
      // shown again with its state, so reset the tape here, not on mount.
      step({ type: "rewind" });
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [duration]);

  const toggle = useCallback(() => {
    if (!inserted) {
      playSound("tape-in");
      setInserted(true);
    }
    if (playing) {
      step({ type: "pause" });
      return;
    }
    if (finished && video.current) video.current.currentTime = 0;
    if (rental.cursedRewound) startCursed();
    step({ type: "play" });
  }, [finished, inserted, playSound, playing, rental.cursedRewound, startCursed]);

  useDeckKeys((key) => (key === "fullscreen" ? tv.toggle() : toggle()), ["toggle", "fullscreen"]);

  const cue = cueAt(cues, elapsed);
  const seconds = Math.floor(elapsed);
  const notice = lookedAway ? `You looked away, ${member.name}.` : rewound ? "Be kind. Rewind." : null;

  return (
    <div ref={tvRef} className={tv.active ? "tv-full" : undefined}>
      <div className="crt">
        <div className="crt-screen crt-on">
          {tape.src ? (
            <video
              ref={video}
              src={tape.src}
              playsInline
              className="crt-video"
              aria-label={tape.title}
              onTimeUpdate={(e) => step({ type: "tick", seconds: e.currentTarget.currentTime - elapsed })}
              onEnded={() => step({ type: "tick", seconds: duration })}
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

          {notice && (
            <p className="osd absolute inset-x-0 top-[38%] z-[8] text-center text-[clamp(1.1rem,3.4vw,2.4rem)]" aria-hidden="true">
              <span className="osd-chip osd-notice">{notice}</span>
            </p>
          )}

          {cue && !notice && (
            <p className="caption-bar" aria-live="polite">
              {cue.text}
            </p>
          )}
        </div>
      </div>

      <div className="tv-controls mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          autoFocus
          className="btn btn-primary deck-btn"
          onClick={toggle}
          aria-keyshortcuts="Space"
          aria-describedby={noteId}
        >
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
      <p id={noteId} className={`tv-note mt-3 ${notice ? "text-crt-amber" : "text-tube-dim"}`}>
        {finished || rental.cursedWatched
          ? `It's over, ${member.name}. You can bring it back now.`
          : lookedAway
            ? `You looked away, ${member.name}. Press Play. It waits for you.`
            : rewound
              ? `Be kind. Rewind. You left before the end, ${member.name}, so it starts again from 0:00.`
              : `No rewinding. No fast-forward. Don't look away. Watch it to the end, ${member.name}.`}
      </p>
    </div>
  );
}
