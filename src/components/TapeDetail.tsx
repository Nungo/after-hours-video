"use client";

import Link from "next/link";
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type PointerEvent } from "react";
import { cursedTape, filmById, films, type Film } from "@/lib/catalogue";
import { formatDueLong, formatTimeLeft } from "@/lib/format";
import { dueTime, timeUntilDue } from "@/lib/time";
import { useStore } from "./StoreProvider";
import { useReducedMotion } from "./useReducedMotion";

/**
 * The back of the box: what the tape is, when it would be due, and the Rent
 * button (or why the store won't rent it). Shared by the desktop panel and
 * the phone bottom sheet.
 */
function TapeBack({
  film,
  headingId,
  autoFocusAction = false,
}: {
  film: Film;
  headingId: string;
  autoFocusAction?: boolean;
}) {
  const { state, now, cursed, locked, rent } = useStore();
  const [notice, setNotice] = useState<{ filmId: string; text: string } | null>(null);
  const reasonId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const member = state.member!;
  const rental = state.rental;
  const isMine = rental?.filmId === film.id;
  const outTitle = rental ? (cursed ? cursedTape().title : filmById(rental.filmId)?.title) : null;

  let body: ReactNode;
  if (isMine && cursed) {
    body = (
      <p className="text-xl">
        {film.title} is gone, {member.name}. The tape you took home isn&apos;t {film.title} any more.
      </p>
    );
  } else if (isMine && rental) {
    body = (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <p className="text-xl">
          It&apos;s yours until {formatDueLong(rental.dueAt)}, {member.name}.{" "}
          <span className="text-tube-dim">{formatTimeLeft(timeUntilDue(rental.dueAt, now))} left.</span>
        </p>
        <Link href="/tape" className="btn btn-primary">
          Play it
        </Link>
      </div>
    );
  } else if (rental) {
    const reason = locked
      ? `Finish your tape, ${member.name}. The shelves stay shut until you've watched it to the end.`
      : cursed
      ? `You still have something of ours, ${member.name}. Bring it back first.`
      : `Return ${outTitle} first, ${member.name}. One tape at a time.`;
    body = (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" className="btn" aria-disabled="true" aria-describedby={reasonId} data-autofocus={autoFocusAction || undefined}>
          Rent this tape
        </button>
        <p id={reasonId} className="text-tube-dim">
          {reason}
        </p>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          className="btn btn-primary"
          aria-describedby={reasonId}
          data-autofocus={autoFocusAction || undefined}
          onClick={() => {
            const result = rent(film.id);
            if (result.ok) {
              setNotice({ filmId: film.id, text: `Rented. Enjoy it, ${member.name}.` });
              requestAnimationFrame(() => heading.current?.focus());
            }
          }}
        >
          Rent this tape
        </button>
        <p id={reasonId} className="text-tube-dim">
          Rent it now and it&apos;s due back {formatDueLong(dueTime(now))}.
        </p>
      </div>
    );
  }

  return (
    <>
      <h2 id={headingId} ref={heading} tabIndex={-1} className="font-sign text-3xl tracking-[0.04em] uppercase">
        {film.title}
      </h2>
      <p className="mt-1 text-lg tracking-[0.12em] text-muted uppercase">
        {film.year} &middot; {film.runtime} min &middot; {film.licence}
      </p>
      <p className="box-tagline mt-3">{film.tagline}</p>
      <p className="mt-1 max-w-prose text-lg leading-snug text-tube-dim">{film.synopsis}</p>
      <div className="mt-4">{body}</div>
      <p role="status" className="mt-2 min-h-[1.4em] text-crt-amber">
        {notice?.filmId === film.id && isMine ? notice.text : ""}
      </p>
    </>
  );
}

/** Desktop: the panel under the shelf. Scrolls itself into view when a box is picked and it's off screen. */
export const TapeDetail = forwardRef<{ reveal(): void }, { filmId: string | null }>(function TapeDetail({ filmId }, ref) {
  const panel = useRef<HTMLElement>(null);
  const headingId = useId();
  const reduced = useReducedMotion();
  const film = filmId ? filmById(filmId) : undefined;

  useImperativeHandle(ref, () => ({
    reveal() {
      // After the selection renders, bring the whole panel on screen if any of it is hidden.
      requestAnimationFrame(() => {
        const el = panel.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top >= 0 && r.bottom <= window.innerHeight) return;
        el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
      });
    },
  }));

  return (
    <section ref={panel} className="panel mt-12 hidden scroll-mb-6 px-6 py-5 md:block" aria-labelledby={film ? headingId : undefined} aria-label={film ? undefined : "Tape details"}>
      {film ? <TapeBack key={film.id} film={film} headingId={headingId} /> : <p className="text-tube-dim">Pick a box off the shelf to read the back.</p>}
    </section>
  );
});

const SWIPE_CLOSE_PX = 90;

/**
 * Phone: the back of the box in a bottom sheet. A modal <dialog>, so focus
 * stays inside and Escape closes it; also closes with the X or a swipe down
 * on the handle.
 */
export function TapeSheet({ filmId, onClose }: { filmId: string | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const film = filmId ? filmById(filmId) : undefined;
  const index = film ? films().findIndex((f) => f.id === film.id) : 0;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (film && !d.open) {
      d.showModal();
      // showModal focuses the first control (the X); start on the action instead.
      d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!film && d.open) d.close();
  }, [film]);

  // Keep the page behind still while the sheet is up.
  useEffect(() => {
    if (!film) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, [film]);

  const onPointerDown = (e: PointerEvent) => {
    start.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current));
  };
  const onPointerUp = () => {
    if (start.current === null) return;
    start.current = null;
    if (drag > SWIPE_CLOSE_PX) dialog.current?.close();
    setDrag(0);
  };

  return (
    <dialog
      ref={dialog}
      className={`sheet md:hidden ${index % 2 === 1 ? "tape-box--blue" : ""}`}
      aria-labelledby={film ? headingId : undefined}
      onClose={onClose}
      style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
    >
      {film && (
        <>
          <div
            className="sheet-handle flex items-center justify-between px-5 pt-2 pb-1"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <span className="text-sm tracking-[0.3em] text-muted uppercase">Back of the box</span>
            <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-12 -translate-x-1/2 rounded-full bg-panel-edge" />
            <button
              type="button"
              className="-mr-2 flex h-11 w-11 items-center justify-center text-2xl text-tube"
              aria-label="Close"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => dialog.current?.close()}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="h-5 w-5">
                <path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
          <div className="px-5 pb-6">
            <TapeBack key={film.id} film={film} headingId={headingId} autoFocusAction />
          </div>
        </>
      )}
    </dialog>
  );
}
