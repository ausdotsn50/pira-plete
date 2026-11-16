"use client";

// Check a route's traced line (UC19): the GeoJSON pnpm data:trace writes,
// opened from its file or pasted, checked against the LPTRP streets, the
// one-way loop, the official length and the stops.
import { useActionState, useId, useRef, useState, type ReactNode } from "react";

import type { LineState } from "@/app/admin/actions";

import { Button, ButtonLink } from "../Button";
import { cx } from "../cx";
import { Banner } from "./Banner";
import { FormFooter } from "./FormFooter";
import { TextArea } from "./fields";
import { useFocusOnRefusal } from "./useFocusOnRefusal";

type LineFormProps = {
  action: (state: LineState, form: FormData) => Promise<LineState>;
  initial: string;
  /** A published route keeps its checked line when a new one fails. */
  published: boolean;
  cancelHref: string;
  /** How to make the line and what it must pass, at the top of the card. */
  guide: ReactNode;
};

export function LineForm({
  action,
  initial,
  published,
  cancelHref,
  guide,
}: LineFormProps) {
  const [state, formAction, pending] = useActionState(action, {
    text: initial,
  });
  const area = useRef<HTMLDetailsElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnRefusal(state, form);
  const fileLabel = useId();
  const [fileName, setFileName] = useState<string>();
  const [dragging, setDragging] = useState(false);
  // A chosen or dropped file fills in the GeoJSON that's sent.
  const readFile = async (file: File) => {
    const textarea = area.current?.querySelector("textarea");
    if (!textarea) return;
    textarea.value = await file.text();
    setFileName(file.name);
  };
  return (
    <form
      ref={form}
      action={formAction}
      className="flex flex-col gap-5 rounded-card border border-line-card bg-surface p-6"
    >
      {guide}
      {state.error && (
        <Banner kind="error" title="Not checked">
          {state.error}
        </Banner>
      )}
      {state.problems && (
        <Banner kind="error" title="The line doesn’t pass">
          {published
            ? "The published line stays. Fix the trace and check it again."
            : "Saved as not passing yet. Fix the trace and check it again."}
        </Banner>
      )}
      {state.problems && (
        <ul className="small flex list-disc flex-col gap-1 pl-5">
          {state.problems.map((problem) => (
            // "T10: the line is …": the check's number is for the tests.
            <li key={problem}>{sentence(problem.replace(/^T\d+:\s*/, ""))}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-1.5 border-t border-divider pt-5">
        <span id={fileLabel} className="small font-semibold">
          Line file
        </span>
        {/* Drop the file here, or choose it: either fills in the GeoJSON. */}
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file) void readFile(file);
          }}
          className={cx(
            "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control border-(length:--border-mid) border-dashed px-4 py-3",
            dragging
              ? "border-action bg-action-tint"
              : "border-marker-dots bg-ground",
          )}
        >
          <label className="secondary inline-flex min-h-tap cursor-pointer items-center rounded-control border-2 border-action bg-surface px-4 font-bold text-action has-[:focus-visible]:shadow-focus">
            Choose file
            <input
              type="file"
              aria-labelledby={fileLabel}
              accept=".geojson,.json,application/geo+json,application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void readFile(file);
              }}
            />
          </label>
          <span className="small min-w-0 truncate text-muted">
            {fileName ? (
              <>
                <span className="font-semibold text-ink">{fileName}</span> is
                ready to check
              </>
            ) : (
              "Or drop the .geojson file here"
            )}
          </span>
        </div>
      </div>
      {/* The file fills this in; pasting is the other way. */}
      <details ref={area}>
        <summary className="small -my-3 cursor-pointer py-3 text-action underline underline-offset-[3px]">
          Or paste the GeoJSON
        </summary>
        <div className="pt-3">
          <TextArea
            name="line"
            label="Line GeoJSON"
            rows={10}
            mono
            defaultValue={state.text}
          />
        </div>
      </details>
      <FormFooter>
        <ButtonLink href={cancelHref} variant="text">
          Cancel
        </ButtonLink>
        <Button type="submit" size="compact" shape="control" disabled={pending}>
          {pending ? "Checking…" : "Check line"}
        </Button>
      </FormFooter>
    </form>
  );
}

/** A problem as a sentence: a capital first letter. */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
