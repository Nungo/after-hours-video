/**
 * Looping beds (store ambience, TV static, music box) that fade in and out
 * instead of starting and stopping hard, and always resume from where they
 * paused: the same <audio> element is reused for the whole visit, and its
 * position is kept in sessionStorage so a reload or a full page load picks up
 * at the same point instead of the start of the file.
 *
 * Every failure is silent: a missing file is reported through `onMissing` and
 * never requested again, and a play() the browser blocks waits for the next
 * click or key press (`retryBlocked`).
 */

export const FADE_MS = 1500;
const STEP_MS = 40;
const POSITIONS_KEY = "ahv-audio-positions";

type Positions = Record<string, number>;

function readPositions(): Positions {
  try {
    const raw = window.sessionStorage.getItem(POSITIONS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Positions) : {};
  } catch {
    return {};
  }
}

function writePosition(name: string, seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return;
  try {
    window.sessionStorage.setItem(POSITIONS_KEY, JSON.stringify({ ...readPositions(), [name]: seconds }));
  } catch {
    // Storage full or blocked: the loop just starts from the top next page load.
  }
}

interface Channel {
  el: HTMLAudioElement;
  level: number;
  /** Where this channel is heading: true = audible at `level`, false = silent and paused. */
  on: boolean;
  timer: number | null;
  blocked: boolean;
}

export class LoopEngine {
  private channels = new Map<string, Channel>();

  constructor(
    private readonly src: (name: string) => string,
    private readonly onMissing: (name: string) => void,
  ) {}

  /** Fades a loop towards on (its level) or off (silent, then paused at its current position). */
  set(name: string, on: boolean, level: number) {
    let ch = this.channels.get(name);
    if (!ch) {
      if (!on) return;
      ch = this.create(name, level);
    }
    ch.level = level;
    if (ch.on === on && !(on && ch.blocked)) {
      // Already heading there; only the level may have changed.
      if (on && ch.timer === null) this.fade(ch, level);
      return;
    }
    ch.on = on;
    if (on) {
      if (ch.el.paused) {
        ch.el.volume = 0;
        this.start(ch);
      }
      this.fade(ch, level);
    } else {
      this.fade(ch, 0, () => {
        ch.el.pause();
        writePosition(name, ch.el.currentTime);
      });
    }
  }

  /** After a click or key press: start any loop the browser refused to play. */
  retryBlocked() {
    for (const ch of this.channels.values()) {
      if (ch.on && ch.blocked) {
        ch.el.volume = 0;
        this.start(ch);
        this.fade(ch, ch.level);
      }
    }
  }

  /** Saves every position, e.g. on pagehide, so the next page load resumes there. */
  savePositions() {
    for (const [name, ch] of this.channels) writePosition(name, ch.el.currentTime);
  }

  /** Stops everything at once (sound turned off or the app unmounting), keeping positions. */
  stopAll() {
    for (const [name, ch] of this.channels) {
      if (ch.timer !== null) window.clearInterval(ch.timer);
      ch.timer = null;
      ch.on = false;
      ch.el.pause();
      writePosition(name, ch.el.currentTime);
    }
  }

  private create(name: string, level: number): Channel {
    const el = new Audio(this.src(name));
    el.loop = true;
    el.preload = "auto";
    el.volume = 0;
    el.addEventListener("error", () => this.onMissing(name), { once: true });
    const saved = readPositions()[name];
    if (typeof saved === "number" && saved > 0) {
      el.addEventListener(
        "loadedmetadata",
        () => {
          if (Number.isFinite(el.duration) && el.duration > 0) el.currentTime = saved % el.duration;
        },
        { once: true },
      );
    }
    const ch: Channel = { el, level, on: false, timer: null, blocked: false };
    this.channels.set(name, ch);
    return ch;
  }

  private start(ch: Channel) {
    ch.blocked = false;
    ch.el.play()?.catch((err: unknown) => {
      if (err instanceof DOMException && err.name === "NotAllowedError") ch.blocked = true;
    });
  }

  /**
   * Time-based ramp, so a throttled background tab still finishes the fade
   * (in fewer, larger steps). A full 0 to level fade takes FADE_MS.
   */
  private fade(ch: Channel, to: number, done?: () => void) {
    if (ch.timer !== null) window.clearInterval(ch.timer);
    const from = ch.el.volume;
    const span = Math.max(ch.level, to, 0.01);
    const duration = (FADE_MS * Math.abs(to - from)) / span;
    if (duration < STEP_MS) {
      ch.el.volume = to;
      ch.timer = null;
      done?.();
      return;
    }
    const t0 = performance.now();
    ch.timer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / duration);
      ch.el.volume = Math.min(1, Math.max(0, from + (to - from) * k));
      if (k >= 1) {
        if (ch.timer !== null) window.clearInterval(ch.timer);
        ch.timer = null;
        done?.();
      }
    }, STEP_MS);
  }
}
