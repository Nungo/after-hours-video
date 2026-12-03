/**
 * VHS transport symbols drawn as SVG in the current text colour, so they
 * render the same everywhere (the OSD font has no ▶ ❚❚ ■ glyphs). Decorative:
 * the button or OSD text next to them carries the meaning.
 */
export type GlyphName = "play" | "pause" | "rew" | "ff" | "stop" | "fullscreen" | "exit-fullscreen";

const PATHS: Record<GlyphName, string> = {
  play: "M3 2 L13 8 L3 14 Z",
  pause: "M3 2 H6.5 V14 H3 Z M9.5 2 H13 V14 H9.5 Z",
  rew: "M8 2 L1 8 L8 14 Z M15 2 L8 8 L15 14 Z",
  ff: "M1 2 L8 8 L1 14 Z M8 2 L15 8 L8 14 Z",
  stop: "M3 3 H13 V13 H3 Z",
  // Four corner brackets pointing out, and pointing in.
  fullscreen: "M1 1 H6 V3 H3 V6 H1 Z M10 1 H15 V6 H13 V3 H10 Z M1 10 H3 V13 H6 V15 H1 Z M13 10 H15 V15 H10 V13 H13 Z",
  "exit-fullscreen": "M4 1 H6 V6 H1 V4 H4 Z M10 1 H12 V4 H15 V6 H10 Z M1 10 H6 V15 H4 V12 H1 Z M10 10 H15 V12 H12 V15 H10 Z",
};

export function DeckGlyph({ name, className = "" }: { name: GlyphName; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`inline-block h-[0.75em] w-[0.75em] align-[-0.05em] ${className}`}>
      <path d={PATHS[name]} fill="currentColor" />
    </svg>
  );
}
