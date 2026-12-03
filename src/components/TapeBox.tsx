"use client";

import Image from "next/image";
import { useState } from "react";
import type { Film } from "@/lib/catalogue";
import { cursedTape } from "@/lib/catalogue";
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
  onSelect: () => void;
}

function CoverArt({ film }: { film: Film }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="cover-art-frame relative mx-[7%] block flex-1 overflow-hidden">
      {!failed && (
        <Image
          src={film.poster}
          alt=""
          fill
          unoptimized
          sizes="12rem"
          onError={() => setFailed(true)}
          className="cover-art object-cover"
        />
      )}
    </span>
  );
}

/** One tape box on the shelf: the cover, an empty rented slot, or the cursed tape in its place. */
export function TapeBox({ film, index, slot, selected, dueAt, memberName, onSelect }: TapeBoxProps) {
  const label =
    slot === "available"
      ? `${film.title}, ${film.year}, ${film.runtime} minutes`
      : slot === "rented"
        ? `${film.title}: out with you, due back ${dueAt ? formatDueLong(dueAt) : ""}`
        : `${film.title}: gone. ${cursedTape().title} is in its place`;

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onSelect}
      className={`tape-box ${slot === "cursed" ? "tape-box--cursed" : index % 2 === 1 ? "tape-box--blue" : ""}`}
    >
      {slot === "available" && (
        <>
          <span className="tape-spine" aria-hidden="true" />
          <span className="tape-cover" aria-hidden="true">
            <span className="flex justify-between bg-black/35 px-[8%] py-0.5 text-[0.8rem] tracking-[0.2em] text-tube uppercase">
              <span>Horror</span>
              <span>{film.year}</span>
            </span>
            <span className="mt-[8%] flex flex-1 flex-col">
              <CoverArt film={film} />
            </span>
            <span className="px-[8%] pt-2 pb-1 font-sign text-[clamp(1rem,1.7vw,1.45rem)] leading-[1.02] tracking-[0.03em] text-tube uppercase [text-wrap:balance]">
              {film.title}
            </span>
            <span className="flex justify-between border-t border-white/15 px-[8%] py-1 text-[0.75rem] tracking-[0.15em] text-tube/85 uppercase">
              <span>{film.runtime} min</span>
              <span>AHV</span>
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
          <span
            aria-hidden="true"
            className="sticker absolute top-[22%] right-[4%] left-[14%] -rotate-3 px-2 py-2 text-center text-[1.25rem]"
          >
            <span className="block font-osd text-sm tracking-[0.25em] uppercase">Out</span>
            <span className="block">{film.title}</span>
            <span className="mt-1 block">due {dueAt ? formatDueShort(dueAt) : ""}</span>
            <span className="block text-right">&mdash; {memberName}</span>
          </span>
        </>
      )}

      {slot === "cursed" && (
        <>
          <span className="tape-spine" aria-hidden="true" />
          <span className="tape-cover tape-cover--cursed" aria-hidden="true">
            <span className="mx-[10%] mt-[18%] block h-[38%] overflow-hidden opacity-60">
              <Static dim={0.55} />
            </span>
            <span className="sticker mx-[10%] mt-[12%] block -rotate-2 px-2 py-1.5 text-center text-[1.2rem]">
              {cursedTape().title.toLowerCase()}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="absolute top-[6%] right-[3%] rotate-6 bg-stamp px-1.5 font-sign text-base tracking-[0.15em] text-tube"
          >
            LATE
          </span>
        </>
      )}
    </button>
  );
}
