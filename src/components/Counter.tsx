"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { formatClock } from "@/lib/format";
import { NAME_MAX_LENGTH, normaliseName } from "@/lib/state";
import { MemberCard } from "./MemberCard";
import { useStoreAmbience } from "./SoundProvider";
import { useStore } from "./StoreProvider";

/** The counter on a first visit: one tube, one clerk, one question. */
export function Counter({ onJoined }: { onJoined: () => void }) {
  useStoreAmbience();
  const { join, persistent, now } = useStore();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!normaliseName(name)) {
      setError(
        name.trim() === "" ? "The card needs a name." : `That won't fit on the card. ${NAME_MAX_LENGTH} letters or fewer.`,
      );
      input.current?.focus();
      return;
    }
    if (join(name)) onJoined();
  }

  return (
    <div className="flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:pt-16">
      <section aria-labelledby={`${inputId}-heading`} className="w-full max-w-xl">
        <h1 id={`${inputId}-heading`} className="sr-only">
          New member
        </h1>
        <div className="panel relative px-6 pt-8 pb-7 sm:px-10">
          <p className="osd-bleed text-lg tracking-[0.25em] text-tube-dim uppercase">The counter &middot; {formatClock(now)}</p>
          <p className="mt-4 text-2xl leading-snug">
            The clerk doesn&apos;t look up.
            <br />
            &ldquo;It&apos;s late. You&apos;ll need a card. Name?&rdquo;
          </p>

          <form onSubmit={submit} noValidate className="mt-8">
            <label htmlFor={inputId} className="block text-lg tracking-[0.2em] text-tube-dim uppercase">
              Name for the card
            </label>
            <div className="mt-2 flex flex-wrap gap-3">
              <input
                ref={input}
                id={inputId}
                name="name"
                autoComplete="given-name"
                autoFocus
                spellCheck={false}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className="min-w-0 flex-1 border-b-2 border-tube-dim bg-transparent px-1 py-1 font-typed text-2xl tracking-[0.12em] text-tube uppercase outline-none focus:border-tube aria-invalid:border-warn"
              />
              <button type="submit" className="btn btn-primary">
                Make my card
              </button>
            </div>
            <p id={errorId} className="mt-2 min-h-[1.5em] text-warn" role={error ? "alert" : undefined}>
              {error}
            </p>
          </form>
        </div>
        <div className="mx-6 h-3 bg-[linear-gradient(to_bottom,#1d211e,#0d0f0e)] sm:mx-10" aria-hidden="true" />

        {!persistent && (
          <p className="mt-6 text-center text-crt-amber">
            This browser won&apos;t let the store keep your card. It will be gone when you close the tab.
          </p>
        )}
      </section>
    </div>
  );
}

/** Straight after joining: the card slides across the counter. */
export function CardIssued({ onContinue }: { onContinue: () => void }) {
  useStoreAmbience();
  const { state } = useStore();
  const heading = useRef<HTMLHeadingElement>(null);

  // Move focus off the form that just disappeared, so screen readers hear the new screen.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  if (!state.member) return null;
  const { name } = state.member;
  return (
    <div className="flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:pt-16">
      <section className="flex w-full max-w-xl flex-col items-center gap-8 text-center">
        <h1 ref={heading} tabIndex={-1} className="text-2xl leading-snug outline-none">
          &ldquo;There you go, {name}.&rdquo;
        </h1>
        <MemberCard member={state.member} className="card-issue" />
        <p className="max-w-md text-xl text-balance text-tube-dim">
          One tape at a time. Due back by twelve noon the next day.
          <br />
          &ldquo;Don&apos;t be late, {name}. We&apos;ll know.&rdquo;
        </p>
        <button type="button" className="btn btn-primary" onClick={onContinue}>
          Step inside
        </button>
      </section>
    </div>
  );
}
