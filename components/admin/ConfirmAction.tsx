"use client";

// A button that asks once before doing something that changes what
// commuters see (UC17): the first press shows the question, what it does,
// and Confirm; the second press does it.
import { useState, useTransition } from "react";

import { Button } from "../Button";

type ConfirmActionProps = {
  label: string;
  question: string;
  /** What it does, in a line under the question. */
  detail: string;
  confirmLabel: string;
  /** A Server Action bound to its arguments. */
  action: () => Promise<unknown>;
  /** A line under the button, until it's pressed: the question replaces it. */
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
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  if (!asking) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <Button
          variant="outline"
          size="compact"
          shape="control"
          onClick={() => setAsking(true)}
        >
          {label}
        </Button>
        {note && <p className="caption text-muted">{note}</p>}
      </div>
    );
  }
  return (
    <div
      role="alertdialog"
      aria-labelledby="confirm-question"
      aria-describedby="confirm-detail"
      className="flex max-w-sm flex-col gap-3 rounded-card border border-line-card bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <p id="confirm-question" className="secondary font-bold">
          {question}
        </p>
        <p id="confirm-detail" className="small text-muted">
          {detail}
        </p>
      </div>
      {/* As every admin form ends: Cancel as a link, the action last. */}
      <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-3">
        <Button variant="text" onClick={() => setAsking(false)}>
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
      </div>
    </div>
  );
}
