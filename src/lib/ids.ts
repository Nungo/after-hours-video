/** Random values for the reducer. Kept apart so state.ts stays pure. */

function randomUint32(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

/** "NNNN-NNNN" */
export function randomMemberNumber(): string {
  const part = () => String(randomUint32() % 10_000).padStart(4, "0");
  return `${part()}-${part()}`;
}

export function randomRentalId(): string {
  return crypto.randomUUID();
}
