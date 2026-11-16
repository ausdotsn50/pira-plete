"use client";

// A button that asks once before doing something that changes what
// commuters see (UC17): the first press opens a dialog with the question,
// what it does, Cancel and the action; the action happens from there. A
// destructive action's confirm is a dialog, as the admin designs have it, so
// the page under it doesn't move and its buttons are always on screen.
import { useId, useLayoutEffect, useRef, useTransition } from "react";

import { Button } from "../Button";
import { FormFooter } from "./FormFooter";

type ConfirmActionProps = {
  label: string;
  question: string;
  /** What it does, in a line under the question. */
  detail: string;
  confirmLabel: string;
  /** A Server Action bound to its arguments. */
  action: () => Promise<unknown>;
  /** A line under the button. */
  note?: string;
};

export function ConfirmAction({
  label,
  question,
  detail,
  confirmLabel,
  action,
  note,
}: ConfirmActionProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const questionId = useId();
  const detailId = useId();
  const [pending, start] = useTransition();

  // Next keeps a page alive, hidden, after leaving it: close the question
  // then, so it isn't still open on coming back.
  useLayoutEffect(() => {
    const open = dialog.current;
    return () => open?.close();
  }, []);

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        ref={opener}
        variant="outline"
        size="compact"
        shape="control"
        aria-haspopup="dialog"
        // showModal moves focus to the first button in it: Cancel, the
        // safe choice.
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </Button>
      {note && <p className="caption text-muted">{note}</p>}

      {/* A white card with a sand footer, like every admin form, over the
          scrim; borders, no shadow. Esc and Cancel close it, and focus goes
          back to the button that opened it. */}
      <dialog
        ref={dialog}
        role="alertdialog"
        aria-labelledby={questionId}
        aria-describedby={detailId}
        onCancel={(event) => {
          // Not while the action is on its way.
          if (pending) event.preventDefault();
        }}
        onClose={() => opener.current?.focus()}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-card border border-line-card bg-surface p-6 text-ink backdrop:bg-scrim"
      >
        {/* Layout inside: a display class on <dialog> itself would show it
            when closed. */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h2 id={questionId} className="section-title">
              {question}
            </h2>
            <p id={detailId} className="secondary text-muted">
              {detail}
            </p>
          </div>
          <FormFooter>
            <Button
              variant="text"
              disabled={pending}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </Button>
            <Button
              size="compact"
              shape="control"
              disabled={pending}
              onClick={() => start(async () => void (await action()))}
            >
              {pending ? "Working…" : confirmLabel}
            </Button>
          </FormFooter>
        </div>
      </dialog>
    </div>
  );
}
