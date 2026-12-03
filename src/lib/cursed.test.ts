import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isFinished, startPlayback, stepPlayback, type CursedPlayback, type PlaybackEvent } from "./cursed";

const RUNS = { numRuns: 500 };
const DURATION = 40;

const eventArb: fc.Arbitrary<PlaybackEvent> = fc.oneof(
  fc.constant({ type: "play" as const }),
  fc.constant({ type: "pause" as const }),
  fc.constant({ type: "lookAway" as const }),
  fc.constant({ type: "rewind" as const }),
  fc.record({ type: fc.constant("tick" as const), seconds: fc.double({ min: -5, max: 15, noNaN: true }) }),
);

function run(events: PlaybackEvent[], start: CursedPlayback = startPlayback(DURATION, false)) {
  const states = [start];
  for (const e of events) states.push(stepPlayback(states[states.length - 1], e, DURATION));
  return states;
}

describe("cursed tape playback", () => {
  it("21. only counts time while playing, and never past the end", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 60 }), (events) => {
        const states = run(events);
        events.forEach((e, i) => {
          const [before, after] = [states[i], states[i + 1]];
          expect(after.elapsed).toBeGreaterThanOrEqual(0);
          expect(after.elapsed).toBeLessThanOrEqual(DURATION);
          if (after.elapsed > before.elapsed) {
            // Progress only comes from a tick while playing, by at most that tick.
            expect(e.type).toBe("tick");
            expect(before.playing).toBe(true);
            if (e.type === "tick") expect(after.elapsed - before.elapsed).toBeLessThanOrEqual(e.seconds + 1e-9);
          }
          if (after.elapsed < before.elapsed) {
            // The only ways back: "Watch again" after the end, or leaving part-way.
            expect(after.elapsed).toBe(0);
            if (e.type === "play") expect(isFinished(before, DURATION)).toBe(true);
            else expect(e.type).toBe("rewind");
          }
        });
      }),
      RUNS,
    );
  });

  it("22. looking away while it plays pauses it and says so until the next play", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 60 }), (events) => {
        const states = run(events);
        events.forEach((e, i) => {
          const [before, after] = [states[i], states[i + 1]];
          if (e.type === "lookAway") {
            expect(after.playing).toBe(false);
            expect(after.elapsed).toBe(before.elapsed);
            expect(after.lookedAway).toBe(before.playing || before.lookedAway);
          }
          if (e.type === "play") expect(after.lookedAway).toBe(false);
          // While looked away, nothing counts until the member presses play (leaving still rewinds).
          if (before.lookedAway && e.type !== "play" && e.type !== "rewind") {
            expect(after.elapsed).toBe(before.elapsed);
            expect(after.lookedAway).toBe(true);
          }
        });
      }),
      RUNS,
    );
  });

  it("22. looking away while paused has no consequence", () => {
    const paused = stepPlayback(stepPlayback(startPlayback(DURATION, false), { type: "play" }, DURATION), { type: "pause" }, DURATION);
    expect(stepPlayback(paused, { type: "lookAway" }, DURATION)).toBe(paused);
  });

  it("23. reaches the end only by watching every second of it", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 80 }), (events) => {
        const states = run(events);
        let watched = 0;
        events.forEach((e, i) => {
          const before = states[i];
          if ((e.type === "play" && isFinished(before, DURATION)) || (e.type === "rewind" && !isFinished(before, DURATION))) watched = 0;
          if (e.type === "tick" && before.playing && e.seconds > 0) watched += e.seconds;
          if (isFinished(states[i + 1], DURATION)) {
            expect(watched + 1e-9).toBeGreaterThanOrEqual(DURATION);
            expect(states[i + 1].playing).toBe(false);
          }
        });
      }),
      RUNS,
    );
  });

  it("24. leaving part-way rewinds to 0:00 and stops; leaving after the end changes nothing", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 60 }), (events) => {
        const s = run(events).at(-1)!;
        const after = stepPlayback(s, { type: "rewind" }, DURATION);
        if (isFinished(s, DURATION)) expect(after).toBe(s);
        else expect(after).toEqual({ elapsed: 0, playing: false, lookedAway: false });
      }),
      RUNS,
    );
  });

  it("starts at the end when already watched, and at 0:00 otherwise", () => {
    expect(startPlayback(DURATION, true)).toEqual({ elapsed: DURATION, playing: false, lookedAway: false });
    expect(startPlayback(DURATION, false).elapsed).toBe(0);
  });
});
