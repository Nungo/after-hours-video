"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { cursedTape, filmById } from "@/lib/catalogue";
import { formatDueLong, formatDueShort } from "@/lib/format";
import { useAnnounce } from "./Announcer";
import { useSound } from "./SoundProvider";
import { useStore } from "./StoreProvider";

/**
 * Phone: while a tape is out, a bar fixed to the bottom of the screen with
 * the tape, its due time, Play and Return. Hidden on the player page, which
 * already shows all of that.
 */
export function RentalBar() {
  const { ready, state, cursed, returnTape } = useStore();
  const { play } = useSound();
  const announce = useAnnounce();
  const pathname = usePathname();
  const reasonId = useId();
  const rental = state.rental;
  const member = state.member;
  if (!ready || !rental || !member || pathname === "/tape") return null;

  const title = cursed ? cursedTape().title : (filmById(rental.filmId)?.title ?? "Your tape");
  const blocked = cursed && !rental.cursedWatched;

  return (
    <>
      {/* Room at the end of the page so the bar never covers content. */}
      <div className="h-20 md:hidden" aria-hidden="true" />
      <section
        aria-label="Your tape"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-panel-edge bg-panel/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgb(0_0_0/0.7)] md:hidden"
      >
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 leading-tight">
            <span className={`block truncate font-sign text-lg tracking-[0.04em] uppercase ${cursed ? "text-crt-amber" : ""}`}>
              {title}
            </span>
            <span className="block text-base text-tube-dim">
              {cursed ? "Late" : <>due {formatDueShort(rental.dueAt)}<span className="sr-only"> ({formatDueLong(rental.dueAt)})</span></>}
            </span>
          </p>
          <Link href="/tape" className="btn btn-primary px-3 text-base">
            Play
          </Link>
          <button
            type="button"
            className="btn px-3 text-base"
            aria-disabled={blocked ? "true" : undefined}
            aria-describedby={blocked ? reasonId : undefined}
            onClick={() => {
              if (!returnTape().ok) return;
              play("tape-out");
              announce(`Returned. Thanks, ${member.name}.`);
              // The bar is about to disappear with the button in it.
              requestAnimationFrame(() => document.getElementById("main")?.focus());
            }}
          >
            Return
          </button>
        </div>
        {blocked && (
          <p id={reasonId} className="mt-1 text-sm text-warn">
            You have to watch it first, {member.name}.
          </p>
        )}
      </section>
    </>
  );
}
