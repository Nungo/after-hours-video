"use client";

import { DeckGlyph } from "./DeckGlyph";

/** FULLSCREEN / EXIT FULLSCREEN, with F as the shortcut. The visible text is the name. */
export function FullscreenButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn deck-btn" onClick={onClick} aria-keyshortcuts={active ? "F Escape" : "F"}>
      <DeckGlyph name={active ? "exit-fullscreen" : "fullscreen"} />
      {active ? "Exit fullscreen" : "Fullscreen"}
    </button>
  );
}
