"use client";

import { useEffect, useRef, useState } from "react";
import { greeting, greetingFollowUp } from "@/lib/copy";
import { MemberCard } from "./MemberCard";
import { MemberStrip } from "./MemberStrip";
import { RentalPanel } from "./RentalPanel";
import { Shelf } from "./Shelf";
import { useDoorBell, useStoreAmbience } from "./SoundProvider";
import { useStore } from "./StoreProvider";
import { TapeDetail, TapeSheet } from "./TapeDetail";
import { TearUpCard } from "./TearUpCard";
import { MOBILE_QUERY, useMediaQuery } from "./useMediaQuery";

/**
 * Desktop: shelf and detail panel, with the card and rental in a sidebar.
 * Phone (under 768px): one screen. Card strip, greeting, a swipeable shelf,
 * the back of the box in a bottom sheet, and the rental bar at the bottom.
 */
export function StoreFront() {
  const { state, now, cursed, persistent } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const mobile = useMediaQuery(MOBILE_QUERY);
  const detail = useRef<{ reveal(): void }>(null);
  const member = state.member;

  // Stepping onto the shop floor rings the door bell (once per visit).
  const ringDoorBell = useDoorBell();
  useStoreAmbience();
  const hasMember = member !== null;
  useEffect(() => {
    if (hasMember) ringDoorBell();
  }, [hasMember, ringDoorBell]);

  if (!member) return null;

  const select = (id: string) => {
    setSelected(id);
    if (mobile) setSheet(id);
    else detail.current?.reveal();
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-1 pb-6 sm:px-8 md:pt-4 md:pb-20">
      <MemberStrip member={member} />

      <div className="mt-4 mb-4 md:mt-0 md:mb-10">
        <h1 className="text-2xl md:text-4xl">{greeting(member.name, now)}</h1>
        <p
          className={`mt-1 text-lg md:text-xl ${member.lateHistory.length > 0 || cursed ? "text-crt-amber" : "text-tube-dim"}`}
        >
          {greetingFollowUp(member, cursed)}
        </p>
        {!persistent && (
          <p className="mt-2 text-crt-amber">This browser won&apos;t keep your card after you close the tab.</p>
        )}
      </div>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* min-w-0: without it the phone swipe row stretches this grid column to its full scroll width. */}
        <div className="min-w-0">
          <Shelf selectedId={selected} onSelect={select} />
          <TapeDetail ref={detail} filmId={selected} />
        </div>
        <aside aria-label="Your card and rental" className="hidden flex-col gap-6 md:flex">
          <MemberCard member={member} />
          <RentalPanel />
          <div>
            <TearUpCard />
          </div>
        </aside>
      </div>

      {mobile && <TapeSheet filmId={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
