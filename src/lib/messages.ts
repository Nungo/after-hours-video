/**
 * The answering machine at home. After Hours Video phones about the tape you
 * have out: a confirmation when you rent it, a reminder on the morning it's
 * due, a last call at a quarter to twelve, and stranger calls once it's late.
 * Pure: the messages follow from the rental and the store clock, so a demo
 * jump past the due time leaves the late calls on the machine at once.
 */
import { formatDueLong } from "./format";
import { HOUR, MINUTE, type Ms } from "./time";
import { isCursed, type StoreState } from "./state";

export type MessageKind = "confirm" | "morning" | "last-call" | "late" | "late-again";

export interface MachineMessage {
  /** Stable per rental and kind, so "heard" survives reloads. */
  id: string;
  kind: MessageKind;
  /** When the store left it (store clock). */
  at: Ms;
  text: string;
}

export const MORNING_BEFORE_DUE: Ms = 3 * HOUR;
export const LAST_CALL_BEFORE_DUE: Ms = 15 * MINUTE;
export const LATE_AGAIN_AFTER_DUE: Ms = 30 * MINUTE;

/** Every message on the machine at `now`, oldest first. Nothing without a member and a tape out. */
export function machineMessages(state: StoreState, now: Ms, titleOf: (filmId: string) => string): MachineMessage[] {
  const { member, rental } = state;
  if (!member || !rental) return [];
  const name = member.name;
  const title = titleOf(rental.filmId);
  const due = rental.dueAt;
  const all: MachineMessage[] = [
    {
      id: `${rental.rentalId}:confirm`,
      kind: "confirm",
      at: rental.rentedAt,
      text: `Hi ${name}, it's After Hours Video. Just confirming you have ${title}. It's due back ${formatDueLong(due)}. Enjoy the movie.`,
    },
    {
      id: `${rental.rentalId}:morning`,
      kind: "morning",
      at: due - MORNING_BEFORE_DUE,
      text: `Morning, ${name}. After Hours Video here. ${title} is due back today by twelve noon. Please be kind, rewind.`,
    },
    {
      id: `${rental.rentalId}:last-call`,
      kind: "last-call",
      at: due - LAST_CALL_BEFORE_DUE,
      text: `${name}, it's a quarter to twelve. We're keeping the counter open for ${title}.`,
    },
  ];
  // The late calls only come once the tape has turned, and only after the due time on the store clock.
  if (isCursed(rental, now)) {
    all.push(
      {
        id: `${rental.rentalId}:late`,
        kind: "late",
        at: due + 1,
        text: `...${name}? It's past twelve. You still have something of ours.`,
      },
      {
        id: `${rental.rentalId}:late-again`,
        kind: "late-again",
        at: due + LATE_AGAIN_AFTER_DUE,
        text: `We know you're there, ${name}. That tape isn't ${title} any more. Please be kind.`,
      },
    );
  }
  // A reminder that would have come before the tape was rented never happened.
  return all.filter((m) => m.at <= now && (m.kind === "confirm" || m.at > rental.rentedAt)).sort((a, b) => a.at - b.at);
}
