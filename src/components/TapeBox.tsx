"use client";

import Image from "next/image";
import { useState } from "react";
import type { Film } from "@/lib/catalogue";
import { bandFor, cursedTape } from "@/lib/catalogue";
import { formatDueLong, formatDueShort } from "@/lib/format";
import { Static } from "./Static";

export type SlotState = "available" | "rented" | "cursed";

interface TapeBoxProps {
  film: Film;
  index: number;
  slot: SlotState;
  selected: boolean;
  dueAt?: number;
  memberName: string;
  /** Id of the "Finish your tape" message while the shelves are locked. */
  lockedBy?: string;
  /** Id of a staff-pick card for this box, read after the box's name. */
  describedBy?: string;
  onSelect: () => void;
}

/**
 * Cover art: the Archive.org thumbnail is a random frame, so it is printed as
 * a duotone in the box colour (paper highlights, box-colour shadows) with
 * grain and wear on top. Every box then reads as part of one shelf. Without
 * an image, the striped print shows instead.
 */
function CoverArt({ film }: { film: Film }) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  return (
    <span className="cover-art-frame" aria-hidden="true">
      {state !== "failed" && (
        <span className={`cover-duo ${state === "loaded" ? "opacity-100" : "opacity-0"}`}>
          <Image
            src={film.poster}
            alt=""
            fill
            unoptimized
            sizes="12rem"
            onLoad={() => setState("loaded")}
            onError={() => setState("failed")}
            className="cover-art object-cover"
          />
        </span>
      )}
      <span className="cover-wear" />
    </span>
  );
}

/** One tape box on the shelf: the cover, an empty rented slot, or the cursed tape in its place. */
export function TapeBox({ film, index, slot, selected, dueAt, memberName, lockedBy, describedBy, onSelect }: TapeBoxProps) {
  // Locked boxes can still be picked up and read, but the back says why they can't be rented.
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-describedby={[lockedBy, describedBy].filter(Boolean).join(" ") || undefined}
      onClick={onSelect}
      className={`tape-box ${slot === "cursed" ? "tape-box--cursed" : index % 2 === 1 ? "tape-box--blue" : ""}${lockedBy ? " tape-box--locked" : ""}`}
    >
      {slot === "available" && (
        <>
          <span className="tape-spine" aria-hidden="true" />
          <span className="tape-cover">
            <span className="flex justify-between bg-black/35 px-[8%] py-0.5 text-[0.8rem] tracking-[0.2em] text-tube uppercase">
              <span aria-hidden="true">{bandFor(film.aisle)}</span>
              <span>{film.year}</span>
            </span>
            <span className="relative flex-1">
              <CoverArt film={film} />
              <span className="cover-title absolute inset-x-0 bottom-0 px-[8%] pt-10 pb-1.5 font-sign text-[clamp(1.05rem,1.7vw,1.5rem)] leading-[1.02] tracking-[0.03em] text-tube uppercase [text-wrap:balance]">
                {film.title}
              </span>
            </span>
            <span className="flex justify-between border-t border-white/15 px-[8%] py-1 text-[0.75rem] tracking-[0.15em] text-tube uppercase">
              <span>{film.runtime} min</span>
              <span aria-hidden="true">AHV</span>
            </span>
          </span>
          <span
            aria-hidden="true"
            className="sticker absolute top-[14%] -right-1 flex h-12 w-12 rotate-12 items-center justify-center rounded-full text-center text-[0.95rem]"
          >
            1 night
          </span>
        </>
      )}

      {slot === "rented" && (
        <>
          <span className="tape-slot-empty" aria-hidden="true" />
          <span className="sticker absolute top-[22%] right-[4%] left-[14%] -rotate-3 px-2 py-2 text-center text-[1.25rem]">
            <span className="block font-osd text-sm tracking-[0.25em] uppercase">Out</span>
            <span className="block">{film.title}</span>
            <span className="mt-1 block">
              due {dueAt ? formatDueShort(dueAt) : ""}
              <span className="sr-only"> ({dueAt ? formatDueLong(dueAt) : ""})</span>
            </span>
            <span className="block text-right">&mdash; {memberName}</span>
          </span>
        </>
      )}

      {slot === "cursed" && (
        <>
          <span className="tape-spine" aria-hidden="true" />
          <span className="sr-only">{film.title} is gone. In its place: </span>
          <span className="tape-cover tape-cover--cursed">
            <span className="mx-[10%] mt-[18%] block h-[38%] overflow-hidden opacity-60" aria-hidden="true">
              <Static dim={0.55} />
            </span>
            <span className="sticker mx-[10%] mt-[12%] block -rotate-2 px-2 py-1.5 text-center text-[1.2rem]">
              {cursedTape().title.toLowerCase()}
            </span>
          </span>
          <span className="absolute top-[6%] right-[3%] rotate-6 bg-stamp px-1.5 font-sign text-base tracking-[0.15em] text-tube">
            LATE
          </span>
        </>
      )}
    </button>
  );
}
