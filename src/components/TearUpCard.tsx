"use client";

import { useId, useRef } from "react";
import { useSound } from "./SoundProvider";
import { useStore } from "./StoreProvider";

/**
 * "Tear up card" with a confirmation step. Uses a native modal <dialog>, which
 * keeps focus inside it, makes the rest of the page inert and closes on Escape.
 */
export function TearUpCard() {
  const { tearUp, state } = useStore();
  const sound = useSound();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  return (
    <>
      <button type="button" className="btn btn-danger text-base" onClick={() => dialog.current?.showModal()}>
        Tear up card
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="panel m-auto max-w-md p-6 text-tube backdrop:bg-black/75"
      >
        <h2 id={titleId} className="font-sign text-3xl tracking-[0.05em] uppercase">
          Tear up your card?
        </h2>
        <p id={bodyId} className="mt-3 text-tube-dim">
          This can&apos;t be undone. The store forgets you, {state.member?.name}: your name, your number, any tape you
          have out, and your record.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          {/* autoFocus: the safe choice gets focus when the dialog opens. */}
          <button type="button" className="btn btn-primary" autoFocus onClick={() => dialog.current?.close()}>
            Keep my card
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              dialog.current?.close();
              sound.reset();
              tearUp();
            }}
          >
            Tear it up
          </button>
        </div>
      </dialog>
    </>
  );
}
