"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { cursedTape, filmById } from "@/lib/catalogue";
import { formatDueLong, formatTimeLeft } from "@/lib/format";
import { dueTime, timeUntilDue } from "@/lib/time";
import { useStore } from "./StoreProvider";

/** The box you picked up: what it is, and whether the store will let you take it home. */
export function TapeDetail({ filmId }: { filmId: string | null }) {
  const { state, now, cursed, rent } = useStore();
  const [notice, setNotice] = useState<{ filmId: string; text: string } | null>(null);
  const reasonId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const film = filmId ? filmById(filmId) : undefined;
  const member = state.member;
  if (!member) return null;

  if (!film) {
    return (
      <section className="panel mt-10 px-6 py-5" aria-label="Tape details">
        <p className="text-tube-dim">Pick a box off the shelf to read the back.</p>
      </section>
    );
  }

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
      <p className="text-xl">
        It&apos;s yours until {formatDueLong(rental.dueAt)}, {member.name}.{" "}
        <span className="text-tube-dim">{formatTimeLeft(timeUntilDue(rental.dueAt, now))} left.</span>
      </p>
    );
  } else if (rental) {
    const reason = cursed
      ? `You still have something of ours, ${member.name}. Bring it back first.`
      : `Return ${outTitle} first, ${member.name}. One tape at a time.`;
    body = (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" className="btn" aria-disabled="true" aria-describedby={reasonId}>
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
    <section className="panel mt-10 px-6 py-5" aria-labelledby={`${reasonId}-title`}>
      <h2 id={`${reasonId}-title`} ref={heading} tabIndex={-1} className="font-sign text-3xl tracking-[0.04em] uppercase">
        {film.title}
      </h2>
      <p className="mt-1 text-lg tracking-[0.12em] text-muted uppercase">
        {film.year} &middot; {film.runtime} min &middot; {film.licence}
      </p>
      <div className="mt-4">{body}</div>
      <p role="status" className="mt-2 min-h-[1.4em] text-crt-amber">
        {notice?.filmId === film.id && isMine ? notice.text : ""}
      </p>
    </section>
  );
}
