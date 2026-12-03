import { formatCardDate } from "@/lib/format";
import type { Member } from "@/lib/state";

/** Decorative barcode derived from the member number, so each card's is different. */
function Barcode({ number }: { number: string }) {
  const digits = number.replace(/\D/g, "").split("").map(Number);
  const bars = digits.flatMap((d, i) => [1 + (d % 3), 1 + ((d + i) % 2), 2 + ((d * 7) % 3)]);
  return (
    <div className="flex h-7 items-stretch gap-[2px]" aria-hidden="true">
      {bars.map((w, i) => (
        <span key={i} className={i % 2 === 0 ? "bg-ink" : "bg-transparent"} style={{ width: `${w}px` }} />
      ))}
    </div>
  );
}

/**
 * The laminated plastic member card: scuffed, typed name, and a rubber stamp
 * once the member has returned a tape late.
 */
export function MemberCard({ member, className = "" }: { member: Member; className?: string }) {
  const late = member.lateHistory.length;
  return (
    <figure
      aria-label={`Member card for ${member.name}`}
      className={`relative aspect-[1.586] text-left w-full max-w-[22rem] overflow-hidden rounded-[14px] bg-card text-ink shadow-[0_10px_30px_rgb(0_0_0/0.6),0_1px_0_rgb(255_255_255/0.4)_inset] ${className}`}
    >
      {/* Header band */}
      <div className="flex items-center justify-between bg-vhs-blue px-4 py-1.5 text-tube">
        <span className="font-sign text-lg tracking-[0.08em] uppercase">After Hours Video</span>
        <span className="text-sm tracking-[0.3em] uppercase">Member</span>
      </div>
      <div className="h-1 bg-vhs-red" aria-hidden="true" />

      <dl
        className={`grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 pt-3 pl-4 font-typed text-[0.8rem] leading-snug ${late > 0 ? "pr-32" : "pr-4"}`}
      >
        <dt className="tracking-wider text-ink/70 uppercase">Name</dt>
        <dd className="truncate text-[1.05rem] font-bold tracking-[0.12em] uppercase [text-shadow:0_0_0.6px_rgb(29_26_22/0.8)]">
          {member.name}
        </dd>
        <dt className="tracking-wider text-ink/70 uppercase">No.</dt>
        <dd className="tracking-[0.2em]">{member.number}</dd>
        <dt className="tracking-wider text-ink/70 uppercase">Since</dt>
        <dd className="tracking-[0.12em]">{formatCardDate(member.joinedAt)}</dd>
        {late > 0 && (
          <>
            <dt className="tracking-wider text-stamp uppercase">Late</dt>
            <dd className="font-bold tracking-[0.12em] whitespace-nowrap text-stamp">RETURNS: {late}</dd>
          </>
        )}
      </dl>

      <div className="absolute right-4 bottom-3 left-4 flex items-end justify-between">
        <Barcode number={member.number} />
        <span className="font-typed text-[0.6rem] tracking-[0.15em] text-ink/70 uppercase">Be kind &middot; Rewind</span>
      </div>

      {late > 0 && (
        <div
          aria-hidden="true"
          className="absolute top-[36%] right-4 -rotate-12 rounded-sm border-[3px] border-double border-stamp px-2 font-sign text-4xl leading-tight tracking-[0.1em] text-stamp opacity-80 mix-blend-multiply card-stamp"
        >
          LATE
        </div>
      )}

      {/* Lamination: sheen and scuffs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[14px] bg-[linear-gradient(115deg,transparent_30%,rgb(255_255_255/0.28)_44%,transparent_58%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[14px] card-scuffs"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[14px] ring-1 ring-white/40 ring-inset" />
    </figure>
  );
}
