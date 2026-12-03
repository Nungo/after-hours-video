/**
 * The cursed tape's playback rules, as a pure step function.
 *
 * - Time only counts while it is playing, and never runs past the end.
 * - Looking away (hidden tab, another window) while it plays pauses it and
 *   marks `lookedAway`, so the TV can say "You looked away" on return.
 *   Looking away while paused costs nothing.
 * - Progress lives only in this state. Leaving the page part-way sends
 *   `rewind` (back to 0:00, stopped), and the store records it separately so
 *   the next visit can say so (see `leaveCursed` in state.ts).
 * - Play after the end starts again from 0:00 ("Watch again").
 */

export interface CursedPlayback {
  /** Seconds watched, 0 to duration. */
  elapsed: number;
  playing: boolean;
  /** Paused because the member looked away; cleared by the next play. */
  lookedAway: boolean;
}

export type PlaybackEvent =
  | { type: "play" }
  | { type: "pause" }
  /** Real time passing (seconds), from the timer or the footage clock. */
  | { type: "tick"; seconds: number }
  /** The tab was hidden or the window lost focus. */
  | { type: "lookAway" }
  /** The member left the page part-way: back to 0:00. */
  | { type: "rewind" };

export function startPlayback(duration: number, watched: boolean): CursedPlayback {
  return { elapsed: watched ? duration : 0, playing: false, lookedAway: false };
}

export function isFinished(s: CursedPlayback, duration: number): boolean {
  return s.elapsed >= duration;
}

export function stepPlayback(s: CursedPlayback, e: PlaybackEvent, duration: number): CursedPlayback {
  switch (e.type) {
    case "play":
      if (isFinished(s, duration)) return { elapsed: 0, playing: true, lookedAway: false };
      if (s.playing && !s.lookedAway) return s;
      return { ...s, playing: true, lookedAway: false };
    case "pause":
      return s.playing ? { ...s, playing: false } : s;
    case "tick": {
      if (!s.playing || !(e.seconds > 0)) return s;
      const elapsed = Math.min(duration, s.elapsed + e.seconds);
      return { ...s, elapsed, playing: elapsed < duration };
    }
    case "lookAway":
      return s.playing ? { ...s, playing: false, lookedAway: true } : s;
    case "rewind":
      // A finished tape stays finished; leaving after the end costs nothing.
      if (isFinished(s, duration) || (s.elapsed === 0 && !s.playing && !s.lookedAway)) return s;
      return { elapsed: 0, playing: false, lookedAway: false };
  }
}
