"use client";

import { useEffect, useRef } from "react";

export type DeckKey = "toggle" | "rew" | "ff" | "stop" | "fullscreen";

/**
 * VHS deck shortcuts: Space play/pause, ← rewind, → fast-forward, S stop,
 * F fullscreen.
 * Ignored while typing, while a modal dialog is open, when modifier keys are
 * held (so Shift+Alt+D stays free), and for Space on a focused button or link,
 * which already activates that control.
 */
export function useDeckKeys(onKey: (key: DeckKey) => void, allowed: readonly DeckKey[]) {
  const handler = useRef(onKey);
  useEffect(() => {
    handler.current = onKey;
  });

  const allowedKey = allowed.join(",");
  useEffect(() => {
    const keys = new Set(allowedKey.split(","));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (document.querySelector("dialog[open]")) return;

      let key: DeckKey | null = null;
      if (e.key === " ") {
        if (target?.closest("button, a")) return;
        key = "toggle";
      } else if (e.key === "ArrowLeft") key = "rew";
      else if (e.key === "ArrowRight") key = "ff";
      else if (e.key === "s" || e.key === "S") key = "stop";
      else if (e.key === "f" || e.key === "F") key = "fullscreen";
      if (!key || !keys.has(key)) return;
      e.preventDefault();
      handler.current(key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [allowedKey]);
}
