"use client";

import { useState } from "react";
import { CardIssued, Counter } from "./Counter";
import { StoreFront } from "./StoreFront";
import { useStore } from "./StoreProvider";

/** First visit: the counter. Just joined: the card. Otherwise: the shelves. */
export function StoreHome() {
  const { state } = useStore();
  const [justJoined, setJustJoined] = useState(false);

  if (!state.member) return <Counter onJoined={() => setJustJoined(true)} />;
  if (justJoined) return <CardIssued onContinue={() => setJustJoined(false)} />;
  return <StoreFront />;
}
