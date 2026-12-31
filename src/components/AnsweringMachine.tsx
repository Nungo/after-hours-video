"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { filmById } from "@/lib/catalogue";
import { formatDueShort } from "@/lib/format";
import { machineMessages } from "@/lib/messages";
import type { StoreState } from "@/lib/state";
import { KEYS, loadHeard, openStore, saveHeard } from "@/lib/storage";
import type { Ms } from "@/lib/time";
import { useStore } from "./StoreProvider";

// "Heard" lives in localStorage, read as an external store so every tab and the header agree.
const listeners = new Set<() => void>();
let cache: { raw: string | null; ids: ReadonlySet<string> } = { raw: null, ids: new Set() };
const NONE: ReadonlySet<string> = new Set();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KEYS.machine) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readHeard(): ReadonlySet<string> {
  try {
    const raw = window.localStorage.getItem(KEYS.machine);
    if (raw !== cache.raw) cache = { raw, ids: new Set(loadHeard(window.localStorage)) };
  } catch {
    // No storage: nothing has been heard yet.
  }
  return cache.ids;
}

function markHeard(ids: readonly string[]) {
  const next = [...new Set([...readHeard(), ...ids])];
  saveHeard(openStore().store, next);
  listeners.forEach((l) => l());
}

const titleOf = (id: string) => filmById(id)?.title ?? "your tape";

/** New (unplayed) messages on the machine, for the blinking light and the header. */
export function useNewMessages(state: StoreState, now: Ms) {
  const heard = useSyncExternalStore(subscribe, readHeard, () => NONE);
  return machineMessages(state, now, titleOf).filter((m) => !heard.has(m.id));
}

/**
 * The answering machine at home, next to the VCR. The store calls about the
 * tape you have out; the red light blinks while there are new messages.
 * "Play messages" shows the transcripts (there is no audio) and marks them heard.
 */
export function AnsweringMachine() {
  const { state, now } = useStore();
  const messages = machineMessages(state, now, titleOf);
  const fresh = useNewMessages(state, now);
  const [open, setOpen] = useState(false);
  const headingId = useId();
  const tapeId = useId();
  const count = fresh.length;

  return (
    <section aria-labelledby={headingId} className="machine">
      <h2 id={headingId} className="text-lg tracking-[0.25em] text-tube-dim uppercase">
        Answering machine
      </h2>
      <div className="mt-3 flex items-center gap-3">
        <span className={`machine-light ${count ? "machine-light--on" : ""}`} aria-hidden="true" />
        <span className="machine-count" aria-hidden="true">
          {count}
        </span>
        <p className="flex-1 text-lg" aria-live="polite">
          {messages.length === 0 ? "No messages." : count === 0 ? "No new messages." : `${count} new message${count === 1 ? "" : "s"}.`}
        </p>
        <button
          type="button"
          className={`btn text-base ${count ? "btn-primary" : ""}`}
          aria-expanded={open}
          aria-controls={tapeId}
          aria-disabled={messages.length === 0 ? "true" : undefined}
          onClick={() => {
            if (messages.length === 0) return;
            if (!open) markHeard(messages.map((m) => m.id));
            setOpen(!open);
          }}
        >
          {open ? "Stop" : "Play messages"}
        </button>
      </div>
      <ol id={tapeId} hidden={!open} className="machine-tape mt-3">
        {messages.map((m, i) => (
          <li key={m.id} className={m.kind.startsWith("late") ? "machine-msg machine-msg--late" : "machine-msg"}>
            <p className="machine-when">
              Message {i + 1} &middot; {formatDueShort(m.at)}
            </p>
            <p>{m.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
