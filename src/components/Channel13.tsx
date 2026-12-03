"use client";

import { useEffect, useRef, useState } from "react";
import { embedUrl, resolveMp4 } from "@/lib/archive";
import { filmById, runtimeOf, schedule, type Film } from "@/lib/catalogue";
import { formatClock, formatDueShort, formatTapePosition, formatTimeLeft } from "@/lib/format";
import { addLocalDays, airingsForNight, channelStatus, formatCountdown, titleForNight, type Airing, type Ms } from "@/lib/time";
import { useAnnounce } from "./Announcer";
import { useAmbienceHold, useSoundLoop } from "./SoundProvider";
import { FullscreenButton } from "./FullscreenButton";
import { Static } from "./Static";
import { useStore } from "./StoreProvider";
import { useDeckKeys } from "./useDeckKeys";
import { useFullscreen } from "./useFullscreen";

const RESYNC_SECONDS = 5;
const slotName = (a: Airing) => (a.slot === "premiere" ? "Premiere" : "Repeat");

/** Minutes before an airing at which the countdown is spoken (no more than once a minute). */
const SPOKEN_MINUTES = new Set([60, 30, 10, 5, 1]);

/** Channel 13: one film a night at 20:00, repeated at 23:00. Static and a countdown otherwise. */
export function Channel13() {
  const { now } = useStore();
  const status = channelStatus(now, schedule(), runtimeOf);
  const night = status.kind === "on-air" ? status.airing.night : status.next.night;
  const tonight = filmById(titleForNight(night, schedule().epoch, schedule().rotation))!;
  const [premiere, repeat] = airingsForNight(night, tonight.runtime);
  // The night after, so the listing always has something to look forward to.
  const tomorrowNight = addLocalDays(night, 1);
  const tomorrow = filmById(titleForNight(tomorrowNight, schedule().epoch, schedule().rotation))!;
  const [tomorrowPremiere, tomorrowRepeat] = airingsForNight(tomorrowNight, tomorrow.runtime);

  const tvRef = useRef<HTMLDivElement>(null);
  const tv = useFullscreen(tvRef);
  useDeckKeys(tv.toggle, ["fullscreen"]);
  // Off air: the static hisses quietly under the countdown. It stops when the broadcast starts.
  useSoundLoop("tv-static", status.kind === "off-air");

  // Screen reader announcements: the state on arrival, a few countdown points, and going live.
  const announce = useAnnounce();
  const spoken = useRef<string | null>(null);
  const title = filmById(status.filmId)!.title;
  const minutesLeft = status.kind === "off-air" ? Math.ceil(status.countdownMs / 60_000) : 0;
  const key = status.kind === "on-air" ? `live:${status.airing.start}` : `next:${status.next.start}:${minutesLeft}`;
  const message =
    status.kind === "on-air"
      ? `Now on Channel 13, live: ${title}, ${slotName(status.airing).toLowerCase()}.`
      : `Next on Channel 13: ${title}, ${slotName(status.next).toLowerCase()} at ${formatClock(status.next.start)}, in ${formatTimeLeft(status.countdownMs)}.`;
  useEffect(() => {
    if (key === spoken.current) return;
    const first = spoken.current === null;
    spoken.current = key;
    if (first || key.startsWith("live:") || SPOKEN_MINUTES.has(minutesLeft)) announce(message);
  }, [key, message, minutesLeft, announce]);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-4 pb-20 sm:px-8">
      <h1 className="sr-only">Channel 13</h1>
      <div ref={tvRef} className={tv.active ? "tv-full" : undefined}>
        <div className="crt">
          <div className="crt-screen">
            {status.kind === "on-air" ? (
              <Broadcast key={status.airing.start} film={filmById(status.filmId)!} airing={status.airing} now={now} />
            ) : (
              <OffAir film={filmById(status.filmId)!} next={status.next} countdownMs={status.countdownMs} now={now} />
            )}
          </div>
        </div>
        <div className="tv-controls mt-4 flex flex-wrap items-center gap-4">
          <FullscreenButton active={tv.active} onClick={tv.toggle} />
          <p className="text-base text-muted">F fullscreen &middot; Esc exits</p>
        </div>
      </div>

      <section aria-labelledby="listing" className="panel mt-8 px-6 py-4">
        <h2 id="listing" className="text-lg tracking-[0.25em] text-tube-dim uppercase">
          Tonight on Channel 13
        </h2>
        <p className="mt-2 font-sign text-3xl tracking-[0.04em] uppercase">
          {tonight.title} <span className="text-tube-dim">({tonight.year})</span>
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-8 text-xl">
          <li>
            {formatClock(premiere.start)} premiere
          </li>
          <li>
            {formatClock(repeat.start)} repeat
          </li>
          <li className="text-tube-dim">{tonight.runtime} min</li>
        </ul>
        <p className="mt-3 text-tube-dim">Miss it and you wait for the repeat. Miss that and it&apos;s gone until next time.</p>

        <div className="mt-5 border-t border-dashed border-panel-edge pt-4">
          <h3 className="text-base tracking-[0.25em] text-tube-dim uppercase">Tomorrow on Channel 13</h3>
          <p className="mt-1 font-sign text-2xl tracking-[0.04em] uppercase">
            {tomorrow.title} <span className="text-tube-dim">({tomorrow.year})</span>
          </p>
          <p className="mt-1 text-lg">
            {formatDueShort(tomorrowPremiere.start)} premiere &middot; {formatClock(tomorrowRepeat.start)} repeat
          </p>
          <p className="mt-1 text-crt-amber">Set the timer on your VCR.</p>
        </div>
      </section>
    </div>
  );
}

function OffAir({ film, next, countdownMs, now }: { film: Film; next: Airing; countdownMs: Ms; now: Ms }) {
  return (
    <>
      <div className="absolute inset-0">
        <Static />
      </div>
      <div className="osd osd-layer flex flex-col justify-between">
        <div className="flex justify-between" aria-hidden="true">
          <span className="osd-chip">CH 13</span>
          <span className="osd-chip">{formatClock(now)}</span>
        </div>
        <div className="mx-auto bg-black/80 px-[1.2em] py-[0.8em] text-center">
          <p className="text-[0.75em] tracking-[0.3em]">Next on Channel 13</p>
          <p className="mt-1">{film.title}</p>
          <p className="text-[0.75em] text-crt-amber">
            {slotName(next)} &middot; {formatClock(next.start)}
          </p>
          <p role="timer" aria-label={`Time until ${film.title}`} className="mt-2 text-[1.9em] tracking-[0.12em]">
            {formatCountdown(countdownMs)}
          </p>
        </div>
        <span />
      </div>
    </>
  );
}

/** Live broadcast: positioned at now − start, like TV. No transport controls. */
function Broadcast({ film, airing, now }: { film: Film; airing: Airing; now: Ms }) {
  const video = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const livePosition = (now - airing.start) / 1000;

  useAmbienceHold(playing);
  // A file shorter than its listed runtime ends in static too ("Please stand by").
  useSoundLoop("tv-static", ended);

  useEffect(() => {
    const controller = new AbortController();
    resolveMp4(film, controller.signal).then((url) => {
      if (!controller.signal.aborted) setSrc(url);
    });
    return () => controller.abort();
  }, [film]);

  // Stay on the live position: re-sync if drift passes a few seconds (also after demo jumps).
  useEffect(() => {
    const v = video.current;
    if (!v || v.readyState < 1) return;
    if (Number.isFinite(v.duration) && livePosition >= v.duration) return;
    if (Math.abs(v.currentTime - livePosition) > RESYNC_SECONDS) v.currentTime = livePosition;
  }, [livePosition]);

  const tuneIn = () => {
    const v = video.current;
    if (!v) return;
    v.currentTime = livePosition;
    v.play().then(
      () => setBlocked(false),
      () => setBlocked(true),
    );
  };

  const embed = src === null || failed;

  return (
    <>
      {embed && (
        <iframe
          src={embedUrl(film.archiveId)}
          title={`${film.title} on the Internet Archive`}
          allow="fullscreen"
          className="absolute inset-0 h-full w-full border-0"
        />
      )}
      {src && !failed && (
        <video
          ref={video}
          src={src}
          preload="auto"
          playsInline
          className="crt-video"
          aria-label={`${film.title}, live on Channel 13`}
          onLoadedMetadata={(e) => {
            e.currentTarget.currentTime = livePosition;
            e.currentTarget.play().then(
              () => setBlocked(false),
              () => setBlocked(true),
            );
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
          }}
          onError={() => setFailed(true)}
        />
      )}
      {ended && (
        <div className="absolute inset-0">
          <Static />
        </div>
      )}

      <div className="osd osd-layer flex flex-col justify-between">
        <div className="flex justify-between" aria-hidden="true">
          <span className="osd-chip">CH 13</span>
          <span className="osd-chip">{formatClock(now)}</span>
        </div>
        <div className="flex items-end justify-between gap-4">
          <span className="osd-chip">
            <span className="inline-block h-[0.55em] w-[0.55em] rounded-full bg-[#ff5a52] align-[0.05em]" aria-hidden="true" />{" "}
            Live &middot; {slotName(airing)}
          </span>
          <span className="osd-chip text-right text-[0.75em]">{film.title}</span>
        </div>
      </div>

      {blocked && !embed && (
        <div className="absolute inset-0 z-[8] flex items-center justify-center bg-black/60">
          <button type="button" className="btn btn-primary text-2xl" onClick={tuneIn} autoFocus>
            Tune in
          </button>
        </div>
      )}
      {ended && (
        <p className="osd absolute inset-x-0 top-1/2 z-[8] -translate-y-1/2 text-center">
          <span className="osd-chip">Please stand by</span>
        </p>
      )}
      {embed && (
        <p className="absolute inset-x-0 bottom-0 z-[8] bg-black/85 px-3 py-1 text-center text-base text-tube">
          Archive.org&apos;s player starts from the top. Live position {formatTapePosition(livePosition)}.
        </p>
      )}
    </>
  );
}
