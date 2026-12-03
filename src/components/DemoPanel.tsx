"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { filmById, runtimeOf, schedule } from "@/lib/catalogue";
import { formatClock, formatClockSeconds, formatDueShort } from "@/lib/format";
import { channelStatus, offsetPastDue, offsetPlusHours, offsetToNextAiring, type Slot } from "@/lib/time";
import { useStore } from "./StoreProvider";

/** ?demo=1 opens the panel on load. */
function demoParam(): boolean {
  return new URLSearchParams(window.location.search).get("demo") === "1";
}
const noSubscribe = () => () => {};

/**
 * Demo controls for judges: move the store clock to airtime or past the due
 * time. They only change the clock offset; every rule then runs as normal.
 * Open with the "For judges: demo clock" button fixed at the bottom of every
 * page, Shift+Alt+D, or ?demo=1.
 */
export function DemoPanel() {
  const { ready, now, state, cursed, setOffset } = useStore();
  const fromUrl = useSyncExternalStore(noSubscribe, demoParam, () => false);
  const [toggled, setToggled] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const open = toggled ?? fromUrl;
  const pathname = usePathname();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyD") {
        e.preventDefault();
        setToggled((t) => !(t ?? demoParam()));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      const active = document.activeElement;
      returnFocus.current = active instanceof HTMLElement && active !== document.body ? active : null;
      heading.current?.focus();
    } else if (returnFocus.current?.isConnected) {
      returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [open]);

  if (!ready) return null;

  const offset = state.offsetMs;
  const rental = state.rental;

  function jumpTo(slot: Slot) {
    const next = offsetToNextAiring(Date.now(), offset, slot, schedule(), runtimeOf);
    setOffset(next);
    const status = channelStatus(Date.now() + next, schedule(), runtimeOf);
    const title = filmById(status.filmId)?.title;
    setMessage(`Store clock set to ${formatClock(Date.now() + next)}. ${title} is on Channel 13.`);
  }

  const pastDueReason = !rental ? "No tape is out." : cursed ? "This tape is already late." : null;
  // On phones the rental bar sits along the bottom edge (not on /tape); stay above it.
  const aboveRentalBar = rental !== null && state.member !== null && pathname !== "/tape";

  return (
    <>
      <div
        className={`judge-strip fixed left-3 z-[61] flex flex-wrap items-center gap-2 md:bottom-3 ${aboveRentalBar ? "bottom-24" : "bottom-3"}`}
      >
        <button
          type="button"
          className="judge-btn"
          aria-expanded={open}
          aria-controls={open ? "demo-panel" : undefined}
          aria-keyshortcuts="Shift+Alt+D"
          onClick={() => setToggled(!open)}
        >
          For judges: demo clock
        </button>
        {offset !== 0 && (
          <button
            type="button"
            onClick={() => setToggled(true)}
            className="bg-crt-amber px-2.5 py-0.5 font-osd text-lg tracking-[0.15em] text-void uppercase"
            aria-label={`Demo clock ${formatClockSeconds(now)}: the store clock is moved. Open demo controls.`}
          >
            Demo clock {formatClockSeconds(now)}
          </button>
        )}
      </div>

      {open && (
        <section
          id="demo-panel"
          aria-labelledby="demo-heading"
          className="fixed right-3 bottom-3 z-[70] w-[min(22rem,calc(100vw-1.5rem))] border border-crt-amber bg-void p-4 text-base shadow-[0_10px_40px_rgb(0_0_0/0.8)]"
          onKeyDown={(e) => {
            if (e.key === "Escape") setToggled(false);
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <h2 id="demo-heading" ref={heading} tabIndex={-1} className="text-lg tracking-[0.2em] text-crt-amber uppercase">
              Demo controls
            </h2>
            <button type="button" className="text-tube-dim underline" onClick={() => setToggled(false)}>
              Close
            </button>
          </div>
          <p className="mt-1">
            Store time: <span className="text-tube">{formatDueShort(now)}:{formatClockSeconds(now).slice(-2)}</span>
            {offset === 0 && <span className="text-muted"> (real time)</span>}
          </p>

          <div className="mt-3 grid gap-2">
            <button type="button" className="btn text-base" onClick={() => jumpTo("premiere")}>
              Jump to 20:00 premiere
            </button>
            <button type="button" className="btn text-base" onClick={() => jumpTo("repeat")}>
              Jump to 23:00 repeat
            </button>
            <button
              type="button"
              className="btn text-base"
              aria-disabled={pastDueReason ? "true" : undefined}
              aria-describedby={pastDueReason ? "demo-past-due-reason" : undefined}
              onClick={() => {
                if (!rental || pastDueReason) return;
                setOffset(offsetPastDue(Date.now(), rental.dueAt));
                setMessage(`Store clock set to one minute past ${formatDueShort(rental.dueAt)}.`);
              }}
            >
              Jump past due time
            </button>
            {pastDueReason && (
              <p id="demo-past-due-reason" className="-mt-1 text-muted">
                {pastDueReason}
              </p>
            )}
            <button
              type="button"
              className="btn text-base"
              onClick={() => {
                setOffset(offsetPlusHours(offset, 1));
                setMessage("Store clock moved forward one hour.");
              }}
            >
              +1 hour
            </button>
            <button
              type="button"
              className="btn text-base"
              aria-disabled={offset === 0 ? "true" : undefined}
              onClick={() => {
                if (offset === 0) return;
                setOffset(0);
                setMessage("Back to real time.");
              }}
            >
              Back to real time
            </button>
          </div>

          <p role="status" className="mt-2 min-h-[1.4em] text-crt-amber">
            {message}
          </p>
          <p className="text-muted">Shift+Alt+D shows or hides this panel. Esc closes it.</p>
        </section>
      )}
    </>
  );
}
