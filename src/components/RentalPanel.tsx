"use client";

import { useId, useRef, useState } from "react";
import { cursedTape, filmById } from "@/lib/catalogue";
import { formatDueShort, formatTimeLeft } from "@/lib/format";
import { timeUntilDue } from "@/lib/time";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSound } from "./SoundProvider";
import { useStore } from "./StoreProvider";

/** What the member has out, and the return slot. */
export function RentalPanel() {
  const { state, now, cursed, returnTape } = useStore();
  const { play } = useSound();
  const onDeck = usePathname() === "/tape";
  const [notice, setNotice] = useState("");
  const reasonId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const member = state.member;
  const rental = state.rental;
  if (!member) return null;

  const film = rental ? filmById(rental.filmId) : undefined;

  return (
    <section aria-labelledby={`${reasonId}-h`} className="panel px-5 py-4">
      <h2 id={`${reasonId}-h`} ref={heading} tabIndex={-1} className="text-lg tracking-[0.25em] text-tube-dim uppercase">
        On loan
      </h2>

      {!rental && <p className="mt-2">Nothing out. Pick something from the shelf.</p>}

      {rental && !cursed && film && (
        <div className="mt-3 flex items-start gap-4">
          <span className="sticker shrink-0 -rotate-3 px-2.5 py-1.5 text-center text-xl">
            due
            <br />
            {formatDueShort(rental.dueAt)}
          </span>
          <div>
            <p className="font-sign text-2xl leading-tight tracking-[0.03em] uppercase">{film.title}</p>
            <p className="mt-1 text-tube-dim">
              {member.name}, it&apos;s due back by twelve noon. {formatTimeLeft(timeUntilDue(rental.dueAt, now))}{" "}
              left.
            </p>
          </div>
        </div>
      )}

      {rental && cursed && (
        <div className="mt-3 flex items-start gap-4">
          <span className="sticker shrink-0 rotate-2 px-2.5 py-1.5 text-center text-xl">
            {cursedTape().title.toLowerCase()}
          </span>
          <p className="text-tube-dim">
            That isn&apos;t {film?.title ?? "the tape you rented"} any more, {member.name}.
          </p>
        </div>
      )}

      {rental && !onDeck && (
        <p className="mt-3">
          <Link href="/tape" className="text-tube underline underline-offset-4">
            {cursed ? "Put it in the deck" : "Watch it in the player"}
          </Link>
        </p>
      )}

      {rental && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            className="btn"
            aria-disabled={cursed && !rental.cursedWatched ? "true" : undefined}
            aria-describedby={cursed && !rental.cursedWatched ? reasonId : undefined}
            onClick={() => {
              const result = returnTape();
              if (result.ok) {
                play("tape-out");
                setNotice(`Returned. Thanks, ${member.name}.`);
                requestAnimationFrame(() => heading.current?.focus());
              }
            }}
          >
            Return tape
          </button>
          {cursed && !rental.cursedWatched && (
            <p id={reasonId} className="text-warn">
              You have to watch it first, {member.name}.
            </p>
          )}
        </div>
      )}

      <p role="status" className="mt-2 min-h-[1.4em] text-crt-amber">
        {!rental ? notice : ""}
      </p>
    </section>
  );
}
