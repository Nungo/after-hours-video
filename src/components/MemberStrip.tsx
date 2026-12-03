"use client";

import { useId, useState } from "react";
import type { Member } from "@/lib/state";
import { MemberCard } from "./MemberCard";
import { TearUpCard } from "./TearUpCard";

/** Phone: the member card as a slim strip (name and number) that opens to the full card. */
export function MemberStrip({ member }: { member: Member }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const late = member.lateHistory.length;

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-md border-l-[6px] border-vhs-blue bg-card px-3 py-1.5 text-left text-ink shadow-[0_4px_14px_rgb(0_0_0/0.5)]"
      >
        <span className="text-xs tracking-[0.25em] text-ink/70 uppercase">Member</span>
        <span className="min-w-0 flex-1 truncate font-typed text-base font-bold tracking-[0.12em] uppercase">
          {member.name}
        </span>
        <span className="font-typed text-sm tracking-[0.15em]">{member.number}</span>
        {late > 0 && (
          <span className="bg-stamp px-1.5 font-sign text-sm tracking-[0.12em] text-tube">LATE &times;{late}</span>
        )}
        <svg viewBox="0 0 16 16" aria-hidden="true" className={`h-3 w-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M2 5 L8 11 L14 5" stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>
      </button>
      <div id={panelId} hidden={!open} className="mt-4">
        <div className="flex flex-col items-center gap-4">
          <MemberCard member={member} />
          <TearUpCard />
        </div>
      </div>
    </div>
  );
}
