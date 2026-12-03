"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { embedUrl, resolveMp4 } from "@/lib/archive";
import type { Film } from "@/lib/catalogue";
import { formatTapePosition } from "@/lib/format";
import { DeckGlyph, type GlyphName } from "./DeckGlyph";
import { FullscreenButton } from "./FullscreenButton";
import { useAmbienceHold, useSound } from "./SoundProvider";
import { useDeckKeys, type DeckKey } from "./useDeckKeys";
import { useFullscreen } from "./useFullscreen";

const SKIP_SECONDS = 10;
const OSD_MS = 3000;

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
 * transport controls and on-screen display. Falls back to the Archive.org
 * embed (with its own controls) if no MP4 can be played.
 */
export function VhsPlayer({ film }: { film: Film }) {
  const video = useRef<HTMLVideoElement>(null);
  const { play: playSound } = useSound();
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [position, setPosition] = useState(0);
  const [osd, setOsd] = useState<Osd | null>(null);
  const [osdUntil, setOsdUntil] = useState(0);
  const [inserted, setInserted] = useState(false);
  const tvRef = useRef<HTMLDivElement>(null);
  const tv = useFullscreen(tvRef);
  const toggleFullscreen = tv.toggle;

  useAmbienceHold(playing);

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

  const act = useCallback(
    (key: DeckKey | "play" | "pause") => {
      if (key === "fullscreen") return toggleFullscreen();
      const v = video.current;
      if (!v) return;
      const action = key === "toggle" ? (v.paused ? "play" : "pause") : key;
      switch (action) {
        case "play":
          if (!inserted) {
            playSound("tape-in");
            setInserted(true);
          }
          v.play().catch(() => setFailed(true));
          show(OSD.play);
          break;
        case "pause":
          v.pause();
          show(OSD.pause);
          break;
        case "rew":
          v.currentTime = Math.max(0, v.currentTime - SKIP_SECONDS);
          show(OSD.rew);
          break;
        case "ff":
          v.currentTime = Math.min(v.duration || Infinity, v.currentTime + SKIP_SECONDS);
          show(OSD.ff);
          break;
        case "stop":
          v.pause();
          v.currentTime = 0;
          show(OSD.stop);
          break;
      }
    },
    [inserted, playSound, show, toggleFullscreen],
  );

  const embed = src === null || failed;
  // The Archive.org embed has its own controls, so only F works there.
  useDeckKeys(act, embed ? ["fullscreen"] : ["toggle", "rew", "ff", "stop", "fullscreen"]);

  const osdVisible = osd !== null && (!playing || osdUntil > 0);

  return (
    <div ref={tvRef} className={tv.active ? "tv-full" : undefined}>
      <div className="crt">
        <div className="crt-screen">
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
                className="crt-video"
                aria-label={`${film.title} (${film.year})`}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onWaiting={() => setStalled(true)}
                onStalled={() => setStalled(true)}
                onPlaying={() => setStalled(false)}
                onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
                onError={() => setFailed(true)}
              />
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

      {embed ? (
        <div className="tv-controls mt-3 flex flex-wrap items-center gap-4">
          <FullscreenButton active={tv.active} onClick={tv.toggle} />
          <p className="text-tube-dim">
            This tape is playing in the Internet Archive&apos;s own player, so the deck buttons aren&apos;t available.
          </p>
        </div>
      ) : (
        <div className="tv-controls mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Deck controls">
          {playing ? (
            <DeckButton glyph={OSD.pause.glyph} label="Pause" keys="Space" onClick={() => act("pause")} />
          ) : (
            <DeckButton glyph={OSD.play.glyph} label="Play" keys="Space" onClick={() => act("play")} primary />
          )}
          <DeckButton glyph={OSD.rew.glyph} label="Rew" keys="ArrowLeft" onClick={() => act("rew")} />
          <DeckButton glyph={OSD.ff.glyph} label="FF" keys="ArrowRight" onClick={() => act("ff")} />
          <DeckButton glyph={OSD.stop.glyph} label="Stop" keys="S" onClick={() => act("stop")} />
          <FullscreenButton active={tv.active} onClick={tv.toggle} />
          <p className="ml-auto text-base text-muted">
            Space play/pause &middot; Left/Right 10 s &middot; S stop &middot; F fullscreen
          </p>
        </div>
      )}
    </div>
  );
}

function DeckButton(props: { glyph: GlyphName; label: string; keys: string; onClick: () => void; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-keyshortcuts={props.keys}
      className={`btn deck-btn ${props.primary ? "btn-primary" : ""}`}
    >
      <DeckGlyph name={props.glyph} />
      {props.label}
    </button>
  );
}
