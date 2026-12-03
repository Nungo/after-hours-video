"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cursedTape, filmById } from "@/lib/catalogue";
import { MINUTE, timeUntilDue } from "@/lib/time";
import { useStore } from "./StoreProvider";

/**
 * One polite live region for the store's spoken notices: due reminders, late
 * notices and the Channel 13 countdown. Visual text stays where it is; this
 * only tells screen reader users about changes they can't see happen.
 */

const AnnounceContext = createContext<(message: string) => void>(() => {});

export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);

  const announce = useCallback((text: string) => {
    // Clear first so the same sentence twice is still read out.
    setMessage("");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(text), 100);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <RentalAnnouncements announce={announce} />
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {message}
      </div>
    </AnnounceContext.Provider>
  );
}

export function useAnnounce() {
  return useContext(AnnounceContext);
}

/** Reminder points before the due time, in minutes. */
const DUE_REMINDERS = [60, 10] as const;

function reminderBucket(msLeft: number): number | null {
  // The smallest reminder point we're already inside, e.g. 10 when 7 minutes are left.
  const inside = DUE_REMINDERS.filter((m) => msLeft > 0 && msLeft <= m * MINUTE);
  return inside.length > 0 ? Math.min(...inside) : null;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/**
 * Speaks when a rental crosses a reminder point or goes late while the page
 * is open. State at page load is shown on screen and isn't announced again.
 */
function RentalAnnouncements({ announce }: { announce: (m: string) => void }) {
  const { ready, state, now, cursed } = useStore();
  const last = useRef<{ rentalId: string; bucket: number | null; cursed: boolean } | null>(null);

  useEffect(() => {
    const rental = state.rental;
    const member = state.member;
    if (!ready || !rental || !member) {
      last.current = null;
      return;
    }
    const bucket = cursed ? null : reminderBucket(timeUntilDue(rental.dueAt, now));
    const prev = last.current;
    last.current = { rentalId: rental.rentalId, bucket, cursed };
    if (!prev || prev.rentalId !== rental.rentalId) return;

    const title = filmById(rental.filmId)?.title ?? "your tape";
    if (cursed && !prev.cursed) {
      announce(`${member.name}, you're late. ${title} is gone. ${cursedTape().title} is in its place.`);
    } else if (bucket !== null && bucket !== prev.bucket) {
      const time = bucket >= 60 ? plural(bucket / 60, "hour") : plural(bucket, "minute");
      announce(`${member.name}, ${title} is due back in ${time}.`);
    }
  }, [ready, state.rental, state.member, now, cursed, announce]);

  return null;
}
