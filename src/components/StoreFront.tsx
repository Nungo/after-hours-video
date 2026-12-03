"use client";

import { useState } from "react";
import { greeting, greetingFollowUp } from "@/lib/copy";
import { MemberCard } from "./MemberCard";
import { RentalPanel } from "./RentalPanel";
import { Shelf } from "./Shelf";
import { useStore } from "./StoreProvider";
import { TapeDetail } from "./TapeDetail";
import { TearUpCard } from "./TearUpCard";

export function StoreFront() {
  const { state, now, cursed, persistent } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const member = state.member;
  if (!member) return null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-20 sm:px-8">
      <div className="mb-10">
        <h1 className="text-3xl sm:text-4xl">{greeting(member.name, now)}</h1>
        <p className={`mt-1 text-xl ${member.lateHistory.length > 0 || cursed ? "text-crt-amber" : "text-tube-dim"}`}>
          {greetingFollowUp(member, cursed)}
        </p>
        {!persistent && (
          <p className="mt-2 text-crt-amber">This browser won&apos;t keep your card after you close the tab.</p>
        )}
      </div>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <Shelf selectedId={selected} onSelect={setSelected} />
          <TapeDetail filmId={selected} />
        </div>
        <aside aria-label="Your card and rental" className="flex flex-col gap-6">
          <MemberCard member={member} />
          <RentalPanel />
          <div>
            <TearUpCard />
          </div>
        </aside>
      </div>
    </div>
  );
}
