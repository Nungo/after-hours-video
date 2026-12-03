/**
 * The store's words. Warm first; the unease comes from what the store
 * remembers, never from shock.
 */
import { filmById } from "./catalogue";
import type { Member } from "./state";
import { partOfDay, type Ms } from "./time";

export function greeting(name: string, now: Ms): string {
  switch (partOfDay(now)) {
    case "small-hours":
      return `Still up, ${name}?`;
    case "morning":
      return `Morning, ${name}.`;
    case "afternoon":
      return `Afternoon, ${name}.`;
    case "evening":
      return `Evening, ${name}.`;
  }
}

/** The second line of the greeting. Once a member has been late, the store never stops mentioning it. */
export function greetingFollowUp(member: Member, cursed: boolean): string {
  const late = member.lateHistory.length;
  if (cursed) return `You still have something of ours, ${member.name}.`;
  if (late === 0) return "Tapes are due back by twelve noon. One at a time.";
  if (late === 1) {
    const title = filmById(member.lateHistory[0].filmId)?.title ?? "that tape";
    return `We haven't forgotten ${title}, ${member.name}.`;
  }
  return `${late} late returns, ${member.name}. We keep count.`;
}
