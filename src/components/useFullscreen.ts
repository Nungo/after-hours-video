"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/**
 * Fills the screen with one element (the TV and its controls).
 *
 * Uses the Fullscreen API where the browser allows it on that element, so
 * Escape exits natively. Where it doesn't (iPhone Safari only allows it on
 * <video>, and an iframe or permissions policy can refuse it), it falls back
 * to "screen mode": the element is fixed over the whole viewport, the page
 * behind stops scrolling, and Escape exits. Either way `active` drives the
 * same `.tv-full` layout. The caller owns the ref and puts it on the element.
 */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [native, setNative] = useState(false);
  const [screenMode, setScreenMode] = useState(false);
  const active = native || screenMode;

  useEffect(() => {
    const onChange = () => setNative(document.fullscreenElement !== null && document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [ref]);

  // Screen mode: Escape exits and the page behind stays still.
  useEffect(() => {
    if (!screenMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) setScreenMode(false);
    };
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [screenMode]);

  // Leaving the page (e.g. returning the tape) must not leave the document in fullscreen.
  useEffect(
    () => () => {
      if (document.fullscreenElement && document.fullscreenElement === ref.current) void document.exitFullscreen().catch(() => {});
    },
    [ref],
  );

  const enter = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (document.fullscreenEnabled && typeof el.requestFullscreen === "function") {
      el.requestFullscreen().catch(() => setScreenMode(true));
    } else {
      setScreenMode(true);
    }
  }, [ref]);

  const exit = useCallback(() => {
    setScreenMode(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);

  const toggle = useCallback(() => (active ? exit() : enter()), [active, enter, exit]);

  return { active, toggle, exit };
}
