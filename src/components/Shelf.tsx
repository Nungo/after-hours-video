"use client";

import Link from "next/link";
import { useId, useRef, type KeyboardEvent } from "react";
import { films } from "@/lib/catalogue";
import { TapeBox, type SlotState } from "./TapeBox";
import { useStore } from "./StoreProvider";

/**
 * The horror aisle. Desktop: two shelves of four. Phone: one swipeable shelf.
 * Every box is a button in tab order; arrow keys, Home and End also move
 * between boxes.
 */
export function Shelf({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string) => void }) {
  const { state, cursed, locked } = useStore();
  const list = useRef<HTMLUListElement>(null);
  const lockId = useId();
  const rental = state.rental;
  const name = state.member?.name ?? "";

  function onKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    const buttons = [...(list.current?.querySelectorAll<HTMLButtonElement>("button.tape-box") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at === -1) return;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? Math.min(at + 1, buttons.length - 1)
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? Math.max(at - 1, 0)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? buttons.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    buttons[next].focus();
  }

  return (
    <section aria-labelledby="aisle-horror">
      <div className="flex justify-center">
        <h2
          id="aisle-horror"
          className="aisle-sign -rotate-1 bg-vhs-red px-6 pt-1 pb-0.5 font-sign text-3xl tracking-[0.2em] text-tube uppercase"
        >
          Horror
        </h2>
      </div>
      <p className="mt-2 hidden text-center text-base tracking-[0.25em] text-muted uppercase md:block">
        Classics &middot; Public domain &middot; One night rental
      </p>

      {locked && (
        // Every box points here (aria-describedby), so keyboard and screen reader users hear it on each one.
        <p id={lockId} className="shelf-lock mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-2 text-center">
          <span className="font-sign text-xl tracking-[0.06em] uppercase md:text-2xl">Finish your tape, {name}.</span>
          <Link href="/tape" className="btn btn-primary text-base">
            Watch it
          </Link>
        </p>
      )}

      <div className="shelf-back -mx-4 mt-4 pt-6 md:mx-0 md:mt-6 md:px-6 md:pt-8">
        <ul
          ref={list}
          onKeyDown={onKeyDown}
          className="shelf-row md:grid md:grid-cols-4 md:gap-y-14 md:pb-6"
          aria-label="Tapes on the shelf"
        >
          {films().map((film, i) => {
            const slot: SlotState = rental?.filmId === film.id ? (cursed ? "cursed" : "rented") : "available";
            return (
              <li key={film.id} className="shelf-slot flex flex-col">
                <TapeBox
                  film={film}
                  index={i}
                  slot={slot}
                  selected={selectedId === film.id}
                  dueAt={rental?.filmId === film.id ? rental.dueAt : undefined}
                  memberName={name}
                  lockedBy={locked ? lockId : undefined}
                  onSelect={() => onSelect(film.id)}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
