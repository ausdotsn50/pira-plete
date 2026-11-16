"use client";

// Editing a route's plan (UC16). The action comes bound from the page, with
// the route's number and the version the form was opened with.
import { useActionState, useRef } from "react";

import type { RouteFormState } from "@/app/admin/actions";
import type { RouteFields } from "@/lib/admin/route-form";

import { Button, ButtonLink } from "../Button";
import { Banner } from "./Banner";
import { FormFooter } from "./FormFooter";
import { TextArea, TextField } from "./fields";
import { useFocusOnRefusal } from "./useFocusOnRefusal";

type RouteFormProps = {
  action: (state: RouteFormState, form: FormData) => Promise<RouteFormState>;
  initial: RouteFields;
  /** A published route goes back to draft when its streets change. */
  published: boolean;
  cancelHref: string;
};

/**
 * The route plan's fields, as the LPTRP lists them, in one white card: 16px
 * between fields, the two numbers side by side, Save and Cancel at the end.
 */
export function RouteForm({
  action,
  initial,
  published,
  cancelHref,
}: RouteFormProps) {
  const [state, formAction, pending] = useActionState(action, {
    fields: initial,
  });
  const form = useRef<HTMLFormElement>(null);
  useFocusOnRefusal(state, form);
  const f = state.fields ?? initial;
  const e = state.errors ?? {};
  return (
    <form
      // A new form for each answer, so every field shows what was sent
      // (React resets a form after its action).
      key={JSON.stringify(state)}
      ref={form}
      action={formAction}
      className="flex flex-col gap-4 rounded-card border border-line-card bg-surface p-6"
    >
      {state.message && (
        <Banner kind="error" title="Not saved">
          {state.message}
        </Banner>
      )}
      <TextField
        name="name"
        label="Route name"
        hint="Like “Tacloban City – Marasbaras”."
        defaultValue={f.name}
        error={e.name}
      />
      <TextField
        name="lptrp_mode"
        label="LPTRP class"
        hint="Like “PUJ Class 2”."
        defaultValue={f.lptrp_mode}
        error={e.lptrp_mode}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="authorized_units"
          label="Units allowed"
          defaultValue={f.authorized_units}
          error={e.authorized_units}
        />
        <TextField
          name="official_length_km"
          label="Length in the route plan (km)"
          defaultValue={f.official_length_km}
          error={e.official_length_km}
        />
      </div>
      <TextArea
        name="street_sequence"
        label="Streets in order"
        hint="One per line, from the terminal and back to it."
        rows={10}
        defaultValue={f.street_sequence}
        error={e.street_sequence}
      />
      {published && (
        <label className="small flex items-start gap-2.5">
          <input
            type="checkbox"
            name="confirm_draft"
            className="mt-0.5 size-4 accent-action"
          />
          If I change the streets, take this route back to draft until its line
          is checked again.
        </label>
      )}
      <FormFooter>
        <ButtonLink href={cancelHref} variant="text">
          Cancel
        </ButtonLink>
        <Button type="submit" size="compact" shape="control" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </FormFooter>
    </form>
  );
}
