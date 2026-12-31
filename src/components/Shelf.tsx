"use client";

import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { AISLES, filmsInAisle, type AisleId } from "@/lib/catalogue";
import { TapeBox, type SlotState } from "./TapeBox";
import { useStore } from "./StoreProvider";

/**
 * The shop floor. Hanging signs pick an aisle (a tab list: arrows, Home and
 * End move between signs). Desktop: rows of four. Phone: one swipeable shelf.
 * Every box is a button in tab order; arrow keys, Home and End also move
 * between boxes. Staff picks carry a handwritten card clipped to the shelf.
 */
export function Shelf({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string) => void }) {
  const { state, cursed, locked } = useStore();
  const [aisle, setAisle] = useState<AisleId>("staff-picks");
  const list = useRef<HTMLUListElement>(null);
  const tabs = useRef<Partial<Record<AisleId, HTMLButtonElement | null>>>({});
  const lockId = useId();
  const base = useId();
  const rental = state.rental;
  const name = state.member?.name ?? "";
  const shown = filmsInAisle(aisle);
  const picks = aisle === "staff-picks";

  function onBoxKeys(e: KeyboardEvent<HTMLUListElement>) {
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

  function onSignKeys(e: KeyboardEvent<HTMLDivElement>) {
    const at = AISLES.findIndex((a) => a.id === aisle);
    const next =
      e.key === "ArrowRight" ? (at + 1) % AISLES.length
      : e.key === "ArrowLeft" ? (at - 1 + AISLES.length) % AISLES.length
      : e.key === "Home" ? 0
      : e.key === "End" ? AISLES.length - 1
      : null;
    if (next === null) return;
    e.preventDefault();
    const id = AISLES[next].id;
    setAisle(id);
    tabs.current[id]?.focus();
  }

  return (
    <section aria-labelledby={`${base}-heading`}>
      <h2 id={`${base}-heading`} className="sr-only">
        The aisles
      </h2>
      <div role="tablist" aria-label="Aisles" onKeyDown={onSignKeys} className="aisle-signs">
        {AISLES.map((a, i) => {
          const on = a.id === aisle;
          return (
            <button
              key={a.id}
              ref={(el) => {
                tabs.current[a.id] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${a.id}`}
              aria-selected={on}
              aria-controls={`${base}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => setAisle(a.id)}
              className={`aisle-sign ${i % 2 === 1 ? "aisle-sign--blue" : ""} ${a.id === "staff-picks" ? "aisle-sign--picks" : ""}`}
            >
              {a.label}
              <span className="sr-only"> ({filmsInAisle(a.id).length} tapes)</span>
            </button>
          );
        })}
      </div>

      {locked && (
        // Every box points here (aria-describedby), so keyboard and screen reader users hear it on each one.
        <p id={lockId} className="shelf-lock mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-2 text-center">
          <span className="font-sign text-xl tracking-[0.06em] uppercase md:text-2xl">Finish your tape, {name}.</span>
          <Link href="/tape" className="btn btn-primary text-base">
            Watch it
          </Link>
        </p>
      )}

      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${aisle}`}
        className="shelf-back -mx-4 mt-4 pt-6 md:mx-0 md:mt-5 md:px-6 md:pt-8"
      >
        <ul
          ref={list}
          key={aisle}
          onKeyDown={onBoxKeys}
          className={`shelf-row md:grid md:grid-cols-4 md:pb-6 ${picks ? "shelf-row--picks md:gap-y-10" : "md:gap-y-14"}`}
          aria-label={`${AISLES.find((a) => a.id === aisle)?.label}: ${shown.length} tapes`}
        >
          {shown.map((film, i) => {
            const slot: SlotState = rental?.filmId === film.id ? (cursed ? "cursed" : "rented") : "available";
            const cardId = `${base}-pick-${film.id}`;
            return (
              <li key={film.id} className="shelf-slot flex flex-col">
                <div className="shelf-spot">
                  <TapeBox
                    film={film}
                    index={i}
                    slot={slot}
                    selected={selectedId === film.id}
                    dueAt={rental?.filmId === film.id ? rental.dueAt : undefined}
                    memberName={name}
                    lockedBy={locked ? lockId : undefined}
                    describedBy={picks && film.staffPick ? cardId : undefined}
                    onSelect={() => onSelect(film.id)}
                  />
                </div>
                {picks && film.staffPick && (
                  <p id={cardId} className="shelf-talker">
                    <span className="shelf-talker-by">{film.staffPick.by} says</span> {film.staffPick.note}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
