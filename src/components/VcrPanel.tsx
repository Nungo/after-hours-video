import { formatTapePosition } from "@/lib/format";

export type VcrMode = "play" | "pause" | "stop" | "ff" | "rew" | "empty";

const MODE_TEXT: Record<VcrMode, string> = { play: "PLAY", pause: "PAUSE", stop: "STOP", ff: "FF", rew: "REW", empty: "" };

/**
 * The VCR under the TV: a tape slot with the rental's label, and a front-panel
 * display. With no tape in, the clock blinks 12:00, because nobody ever set it.
 * Decorative: the deck buttons and the OSD carry the same information.
 */
export function VcrPanel({ mode, position = 0, label }: { mode: VcrMode; position?: number; label?: string }) {
  const empty = mode === "empty";
  return (
    <div className="vcr" aria-hidden="true">
      <div className={`vcr-slot ${empty ? "" : "vcr-slot--loaded"}`}>
        {!empty && label && <span className="vcr-tape-label">{label}</span>}
      </div>
      <div className="vcr-display">
        {empty ? (
          <span className="vcr-blink">12:00</span>
        ) : (
          <>
            <span className="vcr-mode">{MODE_TEXT[mode]}</span>
            <span>{formatTapePosition(position)}</span>
          </>
        )}
      </div>
      <span className="vcr-brand">AHV&nbsp;&middot;&nbsp;HQ VHS</span>
    </div>
  );
}
