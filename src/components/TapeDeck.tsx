"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { filmById } from "@/lib/catalogue";
import { formatDueLong, formatTimeLeft } from "@/lib/format";
import { timeUntilDue } from "@/lib/time";
import { CursedTape } from "./CursedTape";
import { RentalPanel } from "./RentalPanel";
import { useStore } from "./StoreProvider";
import { VhsPlayer } from "./VhsPlayer";

/** The /tape page: whatever the member has out, in the deck. */
export function TapeDeck() {
  const { state, now, cursed } = useStore();
  const member = state.member!;
  const rental = state.rental;
  const film = rental ? filmById(rental.filmId) : undefined;
  const emptyHeading = useRef<HTMLHeadingElement>(null);
  const hadRental = useRef(!!rental);

  // When the tape comes out, the controls that had focus are gone.
  useEffect(() => {
    if (hadRental.current && !rental) emptyHeading.current?.focus();
    hadRental.current = !!rental;
  }, [rental]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-20 sm:px-8">
      {!rental || !film ? (
        <div className="mx-auto max-w-2xl">
          <h1 ref={emptyHeading} tabIndex={-1} className="text-3xl">
            The deck is empty, {member.name}.
          </h1>
          <div className="crt mt-8">
            <div className="crt-screen">
              <p className="osd osd-layer flex items-center justify-center">
                <span className="osd-chip">No tape</span>
              </p>
            </div>
          </div>
          <p className="mt-6 text-xl text-tube-dim">
            Pick something from the{" "}
            <Link href="/" className="text-tube underline underline-offset-4">
              shelves
            </Link>
            . One tape at a time.
          </p>
        </div>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            {cursed ? (
              <>
                <h1 className="font-sign text-4xl tracking-[0.04em] uppercase">Please be kind</h1>
                <p className="mt-1 mb-6 text-xl text-crt-amber">
                  This isn&apos;t {film.title} any more, {member.name}.
                </p>
                <CursedTape member={member} rental={rental} />
              </>
            ) : (
              <>
                <h1 className="font-sign text-4xl tracking-[0.04em] uppercase">{film.title}</h1>
                <p className="mt-1 mb-6 text-xl text-tube-dim">
                  {member.name}, this one&apos;s due back {formatDueLong(rental.dueAt)}.{" "}
                  {formatTimeLeft(timeUntilDue(rental.dueAt, now))} left.
                </p>
                <VhsPlayer key={film.id} film={film} />
              </>
            )}
          </div>
          <aside aria-label="Your rental">
            <RentalPanel />
          </aside>
        </div>
      )}
    </div>
  );
}
