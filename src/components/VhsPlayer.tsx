"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { embedUrl, resolveMp4 } from "@/lib/archive";
import type { Film } from "@/lib/catalogue";
import { formatTapePosition } from "@/lib/format";
import { DeckGlyph, type GlyphName } from "./DeckGlyph";
import { FullscreenButton } from "./FullscreenButton";
import { useSound } from "./SoundProvider";
import { VcrPanel, type VcrMode } from "./VcrPanel";
import { useDeckKeys, type DeckKey } from "./useDeckKeys";
import { useFullscreen } from "./useFullscreen";
import { useReducedMotion } from "./useReducedMotion";

const SKIP_SECONDS = 10;
const OSD_MS = 3000;
/** Forward search (CUE) speed, and reverse search (REVIEW) step per tick. */
const CUE_RATE = 6;
const REVIEW_STEP_S = 0.75;
const REVIEW_TICK_MS = 125;
/** The warning card and "Feature presentation" before the film, like the start of a rental tape. */
const PREROLL: readonly { step: Preroll; ms: number }[] = [
  { step: "leader", ms: 1200 },
  { step: "warning", ms: 5000 },
  { step: "feature", ms: 2600 },
];
/** Paused this long, the TV's screensaver (the store's logo) starts drifting. */
const SCREENSAVER_MS = 40_000;

type Preroll = "leader" | "warning" | "feature";
type Osd = { label: string; glyph: GlyphName };

const OSD: Record<"play" | "pause" | "rew" | "ff" | "stop", Osd> = {
  play: { label: "Play", glyph: "play" },
  pause: { label: "Pause", glyph: "pause" },
  rew: { label: "Rew", glyph: "rew" },
  ff: { label: "FF", glyph: "ff" },
  stop: { label: "Stop", glyph: "stop" },
};

/**
 * The rented tape in a VHS deck: Archive.org MP4 in a <video> with our own
 * transport controls, on-screen display and VCR behaviour. Playing from the
 * start runs the store's warning card first (FF skips it). FF and REW while
 * playing search through the picture like a real deck; while stopped they
 * skip 10 seconds. Falls back to the Archive.org embed (with its own
 * controls) if no MP4 can be played.
 */
export function VhsPlayer({ film }: { film: Film }) {
  const video = useRef<HTMLVideoElement>(null);
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [position, setPosition] = useState(0);
  const [osd, setOsd] = useState<Osd | null>(null);
  const [osdUntil, setOsdUntil] = useState(0);
  const [inserted, setInserted] = useState(false);
  const [preroll, setPreroll] = useState<Preroll | null>(null);
  const [search, setSearch] = useState<"cue" | "review" | null>(null);
  const [poke, setPoke] = useState(0);
  const [saver, setSaver] = useState(false);
  const [status, setStatus] = useState("");
  const tvRef = useRef<HTMLDivElement>(null);
  const tv = useFullscreen(tvRef);
  const toggleFullscreen = tv.toggle;

  useEffect(() => {
    const controller = new AbortController();
    resolveMp4(film, controller.signal).then((url) => {
      if (!controller.signal.aborted) setSrc(url);
    });
    return () => controller.abort();
  }, [film]);

  // Hide the OSD a few seconds after the last action (it stays up while paused).
  useEffect(() => {
    if (!osd || !playing) return;
    const id = window.setTimeout(() => setOsdUntil(0), Math.max(0, osdUntil - Date.now()));
    return () => window.clearTimeout(id);
  }, [osd, osdUntil, playing]);

  const show = useCallback((o: Osd) => {
    setOsd(o);
    setOsdUntil(Date.now() + OSD_MS);
  }, []);

  // The pre-roll steps forward on timers, then the film starts.
  useEffect(() => {
    if (!preroll) return;
    const at = PREROLL.findIndex((p) => p.step === preroll);
    const id = window.setTimeout(() => {
      const next = PREROLL[at + 1];
      if (next) {
        setPreroll(next.step);
        if (next.step === "feature") setStatus(`Feature presentation: ${film.title}.`);
      } else {
        setPreroll(null);
        video.current?.play().catch(() => setFailed(true));
      }
    }, PREROLL[at].ms);
    return () => window.clearTimeout(id);
  }, [preroll, film.title]);

  // Reverse search: step back through the picture until REW is released or the tape is at the start.
  useEffect(() => {
    if (search !== "review") return;
    const v = video.current;
    if (!v) return;
    v.pause();
    const id = window.setInterval(() => {
      const t = Math.max(0, v.currentTime - REVIEW_STEP_S);
      v.currentTime = t;
      setPosition(t);
      if (t <= 0) {
        setSearch(null);
        show(OSD.stop);
      }
    }, REVIEW_TICK_MS);
    return () => window.clearInterval(id);
  }, [search, show]);

  // Forward search plays fast and silent, like a deck's picture search.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.playbackRate = search === "cue" ? CUE_RATE : 1;
    v.muted = search !== null;
  }, [search]);

  // Paused or stopped long enough, the screensaver drifts in. Any deck action restarts the wait.
  const idle = !playing && !preroll && search === null;
  useEffect(() => {
    if (!idle) return;
    const id = window.setTimeout(() => setSaver(true), SCREENSAVER_MS);
    return () => window.clearTimeout(id);
  }, [idle, poke]);

  const insert = useCallback(() => {
    if (inserted) return;
    playSound("tape-in");
    setInserted(true);
  }, [inserted, playSound]);

  const act = useCallback(
    (key: DeckKey | "play" | "pause") => {
      if (key === "fullscreen") return toggleFullscreen();
      const v = video.current;
      if (!v) return;
      setSaver(false);
      setPoke((n) => n + 1);
      const action = key === "toggle" ? (preroll || !v.paused ? "pause" : "play") : key;

      // During the pre-roll only FF (skip it), Stop and Pause do anything.
      if (preroll) {
        if (action === "ff") {
          setPreroll(null);
          setStatus("");
          show(OSD.ff);
          v.play().catch(() => setFailed(true));
        } else if (action === "stop" || action === "pause") {
          setPreroll(null);
          setStatus("");
          show(OSD.stop);
        }
        return;
      }

      switch (action) {
        case "play":
          insert();
          setSearch(null);
          if (v.currentTime < 1) {
            // From the top of the tape: the store's warning card first.
            setPreroll("leader");
            setStatus(`Playing the store's warning before ${film.title}. FF skips it.`);
          } else {
            v.play().catch(() => setFailed(true));
          }
          show(OSD.play);
          break;
        case "pause":
          setSearch(null);
          v.pause();
          show(OSD.pause);
          break;
        case "rew":
          if (!v.paused || search === "cue") {
            setSearch(search === "review" ? null : "review");
            if (search === "review") v.play().catch(() => setFailed(true));
          } else {
            v.currentTime = Math.max(0, v.currentTime - SKIP_SECONDS);
          }
          show(OSD.rew);
          break;
        case "ff":
          if (search === "review") {
            setSearch("cue");
            v.play().catch(() => setFailed(true));
          } else if (!v.paused) {
            setSearch(search === "cue" ? null : "cue");
          } else {
            v.currentTime = Math.min(v.duration || Infinity, v.currentTime + SKIP_SECONDS);
          }
          show(OSD.ff);
          break;
        case "stop":
          setSearch(null);
          v.pause();
          v.currentTime = 0;
          show(OSD.stop);
          break;
      }
    },
    [film.title, insert, preroll, search, show, toggleFullscreen],
  );

  const embed = src === null || failed;
  // The Archive.org embed has its own controls, so only F works there.
  useDeckKeys(act, embed ? ["fullscreen"] : ["toggle", "rew", "ff", "stop", "fullscreen"]);

  const osdVisible = osd !== null && (!playing || osdUntil > 0 || search !== null);
  const paused = !playing && !preroll && search === null && position > 0;
  const mode: VcrMode = preroll ? "play" : search === "cue" ? "ff" : search === "review" ? "rew" : playing ? "play" : paused ? "pause" : "stop";

  return (
    <div ref={tvRef} className={tv.active ? "tv-full" : undefined}>
      <div className="crt">
        <div className="crt-screen crt-on">
          {src === undefined && (
            <p className="osd osd-layer flex items-center justify-center">
              <span className="osd-chip">Loading tape...</span>
            </p>
          )}

          {embed && (
            <iframe
              src={embedUrl(film.archiveId)}
              title={`${film.title} on the Internet Archive`}
              allow="fullscreen"
              className="absolute inset-0 h-full w-full border-0"
            />
          )}

          {src && !failed && (
            <>
              <video
                ref={video}
                src={src}
                preload="metadata"
                playsInline
                className={`crt-video ${paused && !reduced ? "crt-video--paused" : ""}`}
                aria-label={`${film.title} (${film.year})`}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                  setPlaying(false);
                  setSearch(null);
                }}
                onWaiting={() => setStalled(true)}
                onStalled={() => setStalled(true)}
                onPlaying={() => setStalled(false)}
                onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
                onError={() => setFailed(true)}
              />
              {(search !== null || paused) && <div className={`scan-bars ${search ? "scan-bars--search" : "scan-bars--pause"}`} aria-hidden="true" />}
              {preroll && <PrerollCard step={preroll} title={film.title} />}
              {saver && idle && <div className="tv-screensaver" aria-hidden="true"><span className="tv-screensaver-logo">AHV</span></div>}
              <div className="osd osd-layer flex flex-col justify-between" aria-hidden="true">
                <div className={`osd-fade flex justify-between ${osdVisible ? "opacity-100" : "opacity-0"}`}>
                  <span className={osd ? "osd-chip" : undefined}>
                    {osd && (
                      <>
                        {osd.label} <DeckGlyph name={osd.glyph} />
                      </>
                    )}
                  </span>
                  <span className="osd-chip">{formatTapePosition(position)}</span>
                </div>
                {stalled && playing && (
                  <p className="text-center">
                    <span className="osd-chip">Tracking...</span>
                  </p>
                )}
                <span />
              </div>
            </>
          )}
        </div>
      </div>

      <VcrPanel mode={embed ? "stop" : mode} position={position} label={film.title} />
      <p role="status" className="sr-only">
        {status}
      </p>

      {embed ? (
        <div className="tv-controls mt-3 flex flex-wrap items-center gap-4">
          <FullscreenButton active={tv.active} onClick={tv.toggle} />
          <p className="text-tube-dim">
            This tape is playing in the Internet Archive&apos;s own player, so the deck buttons aren&apos;t available.
          </p>
        </div>
      ) : (
        <div className="tv-controls mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Deck controls">
          {playing || preroll ? (
            <DeckButton glyph={OSD.pause.glyph} label="Pause" keys="Space" onClick={() => act("pause")} />
          ) : (
            <DeckButton glyph={OSD.play.glyph} label="Play" keys="Space" onClick={() => act("play")} primary />
          )}
          <DeckButton glyph={OSD.rew.glyph} label="Rew" keys="ArrowLeft" pressed={search === "review"} onClick={() => act("rew")} />
          <DeckButton glyph={OSD.ff.glyph} label="FF" keys="ArrowRight" pressed={search === "cue"} onClick={() => act("ff")} />
          <DeckButton glyph={OSD.stop.glyph} label="Stop" keys="S" onClick={() => act("stop")} />
          <FullscreenButton active={tv.active} onClick={tv.toggle} />
          <p className="ml-auto text-base text-muted">
            Space play/pause &middot; FF/REW while playing to search &middot; Left/Right 10 s &middot; S stop &middot; F fullscreen
          </p>
        </div>
      )}
    </div>
  );
}

/** The cards at the top of a rental tape: leader noise, the store's warning, then the feature. */
function PrerollCard({ step, title }: { step: Preroll; title: string }) {
  if (step === "leader") return <div className="preroll preroll--leader" aria-hidden="true" />;
  if (step === "warning") {
    return (
      <div className="preroll preroll--warning" aria-hidden="true">
        <p className="preroll-heading">Warning</p>
        <p>This videocassette is the property of After Hours Video.</p>
        <p>It is rented to you for one night and is due back by 12:00 noon.</p>
        <p>Late returns are remembered.</p>
        <p className="preroll-kind">Please be kind. Rewind.</p>
        <p className="preroll-skip">FF to skip</p>
      </div>
    );
  }
  return (
    <div className="preroll preroll--feature" aria-hidden="true">
      <p className="preroll-small">After Hours Video presents</p>
      <p className="preroll-title">{title}</p>
      <p className="preroll-small">Feature presentation</p>
    </div>
  );
}

function DeckButton(props: { glyph: GlyphName; label: string; keys: string; onClick: () => void; primary?: boolean; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-keyshortcuts={props.keys}
      aria-pressed={props.pressed === undefined ? undefined : props.pressed}
      className={`btn deck-btn ${props.primary || props.pressed ? "btn-primary" : ""}`}
    >
      <DeckGlyph name={props.glyph} />
      {props.label}
    </button>
  );
}
