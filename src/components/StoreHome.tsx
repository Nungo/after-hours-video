"use client";

import { useState, type ReactNode } from "react";
import { CardIssued, Counter } from "./Counter";
import { useDoorBell } from "./SoundProvider";
import { StoreFront } from "./StoreFront";
import { StoreGate, useStore } from "./StoreProvider";

/**
 * Nothing past the counter without a card: shows the counter on a first
 * visit, the new card straight after joining, then the children.
 */
export function MemberGate({ children }: { children: ReactNode }) {
  const { state } = useStore();
  const [justJoined, setJustJoined] = useState(false);
  const ringDoorBell = useDoorBell();

  if (!state.member) return <Counter onJoined={() => setJustJoined(true)} />;
  if (justJoined) {
    return (
      <CardIssued
        onContinue={() => {
          setJustJoined(false);
          // "Step inside" is a click, so the browser lets the bell ring.
          ringDoorBell();
          // The button is about to disappear; start keyboard users at the top of the content.
          requestAnimationFrame(() => document.getElementById("main")?.focus());
        }}
      />
    );
  }
  return <>{children}</>;
}

/** Waits for stored state, then gates on the member card. */
export function MemberPage({ children }: { children: ReactNode }) {
  return (
    <StoreGate>
      <MemberGate>{children}</MemberGate>
    </StoreGate>
  );
}

export function StoreHome() {
  return (
    <MemberGate>
      <StoreFront />
    </MemberGate>
  );
}
