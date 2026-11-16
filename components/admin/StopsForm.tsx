"use client";

// A route's stops from its fare matrix (UC18): the vehicle type the matrix
// names, and its two lists of landmarks typed as printed, one "km, name" per
// line. Under it, folded away until it's needed, a place for a landmark that
// isn't one yet.
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import type { PlaceState, StopsState } from "@/app/admin/actions";

import type { MatrixProblem } from "@/lib/admin/matrix-stops";

import { Button, ButtonLink } from "../Button";
import { IconSvg } from "../Icon";
// Just these two, so the others stay out of the browser bundle.
import { add, close } from "../icons.generated";
import { cx } from "../cx";
import { Banner } from "./Banner";
import { FormFooter } from "./FormFooter";
import { Select, TextField, VEHICLE_OPTIONS } from "./fields";
import { useFocusOnRefusal } from "./useFocusOnRefusal";

type StopsFormProps = {
  action: (state: StopsState, form: FormData) => Promise<StopsState>;
  addPlace: (state: PlaceState, form: FormData) => Promise<PlaceState>;
  initial: StopsState;
  /** The route's short name, for the two lists: "Marasbaras". */
  title: string;
  /** The place names the lists can use, as the matrix prints them. */
  placeNames: readonly string[];
  /** A published route goes back to draft when its stops change. */
  published: boolean;
  cancelHref: string;
};

export function StopsForm({
  action,
  addPlace,
  initial,
  title,
  placeNames,
  published,
  cancelHref,
}: StopsFormProps) {
  const [state, formAction, pending] = useActionState(action, initial);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnRefusal(state, form);
  const problems = state.problems ?? [];
  const placesId = useId();
  const unknown = state.unknown ?? [];
  return (
    <>
      <form
        key={JSON.stringify(state)}
        ref={form}
        action={formAction}
        className="flex flex-col gap-5 rounded-card border border-line-card bg-surface p-6"
      >
        {/* One message for everything that stopped the save. */}
        {(state.message || unknown.length > 0 || problems.length > 0) && (
          <Banner kind="error" title="Not saved">
            {[
              state.message,
              problems.length > 0 && "See the notes under the lists.",
              unknown.length > 0 &&
                `${unknown.join(", ")} ${unknown.length === 1 ? "isn’t a place" : "aren’t places"} yet: add ${unknown.length === 1 ? "it" : "each"} below.`,
            ]
              .filter(Boolean)
              .join(" ")}
          </Banner>
        )}
        <div className="max-w-xs">
          <Select
            name="vehicle_class"
            label="Vehicle type"
            hint="As the matrix’s title names it."
            options={VEHICLE_OPTIONS}
            defaultValue={state.vehicle_class}
          />
        </div>
        {/* Side by side from 768px on one five-row grid, so both lists'
            titles, hints, tables and links line up. */}
        <div className="flex flex-col gap-6 md:grid md:grid-cols-2 md:grid-rows-[repeat(5,auto)] md:gap-x-6 md:gap-y-2">
          <MatrixList
            name="inbound"
            label={`${title} to Tacloban City`}
            hint="Starts at km 0 at the terminal. Its last landmark is where the second list starts."
            text={state.inbound ?? ""}
            problems={problems.filter((p) => p.direction === "inbound")}
            unknown={unknown}
            placesId={placesId}
          />
          <MatrixList
            name="outbound"
            label={`Tacloban City to ${title}`}
            hint="Starts at km 0 where the first list ends, and ends back at the terminal."
            text={state.outbound ?? ""}
            problems={problems.filter((p) => p.direction === "outbound")}
            unknown={unknown}
            placesId={placesId}
          />
        </div>
        <datalist id={placesId}>
          {placeNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        {published && (
          <label className="small flex items-start gap-2.5">
            <input
              type="checkbox"
              name="confirm_draft"
              className="mt-0.5 size-4 accent-action"
            />
            If the stops change, take this route back to draft until its line is
            checked again.
          </label>
        )}
        <FormFooter>
          <ButtonLink href={cancelHref} variant="text">
            Cancel
          </ButtonLink>
          <Button
            type="submit"
            size="compact"
            shape="control"
            disabled={pending}
          >
            {pending ? "Saving…" : "Save stops"}
          </Button>
        </FormFooter>
      </form>

      {/* Opens by itself when a save found a landmark that isn't a place. */}
      <details
        key={unknown.join()}
        open={unknown.length > 0}
        className="rounded-card border border-line-card bg-surface"
      >
        <summary className="secondary flex min-h-tap cursor-pointer items-center px-6 font-bold text-action">
          A landmark isn’t a place yet?
        </summary>
        <div className="flex flex-col gap-4 border-t border-divider px-6 pt-4 pb-6">
          <p className="small text-muted">
            Places so far: {placeNames.join(", ") || "none"}.
          </p>
          <AddPlaceForm action={addPlace} name={unknown[0]} />
        </div>
      </details>
    </>
  );
}

/** A landmark that isn't a place yet: its name as printed, and its pin. */
function AddPlaceForm({
  action,
  name,
}: {
  action: (state: PlaceState, form: FormData) => Promise<PlaceState>;
  name?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useFocusOnRefusal(state, form);
  return (
    <form ref={form} action={formAction} className="flex flex-col gap-4">
      {state.added && (
        <Banner kind="done" title={`${state.added} added`}>
          Save the stops again to use it.
        </Banner>
      )}
      {state.error && (
        <Banner kind="error" title="Not added">
          {state.error}
        </Banner>
      )}
      <TextField
        name="name"
        label="Name, as the matrix prints it"
        defaultValue={name}
      />
      <div className="flex flex-col gap-2">
        <p className="small text-muted">
          Its pin: from OpenStreetMap or geojson.io, right-click, “What’s
          here?”.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="lat" label="Latitude" />
          <TextField name="lng" label="Longitude" />
        </div>
      </div>
      <FormFooter>
        <Button type="submit" size="compact" shape="control" disabled={pending}>
          {pending ? "Adding…" : "Add place"}
        </Button>
      </FormFooter>
    </form>
  );
}

/**
 * A list as the landmark at each km: index 0 is km 0. The matrix prints a
 * row for every whole km, so a km with no landmark is an empty name.
 */
const namesFrom = (text: string): string[] => {
  const names: string[] = [];
  for (const line of text.split("\n")) {
    const match = /^\s*(\d+)\s*[,\t]\s*(.*?)\s*$/.exec(line);
    if (match) names[Number(match[1])] = match[2] ?? "";
  }
  const filled = Array.from(names, (name) => name ?? "");
  return filled.length > 0 ? filled : [""];
};

/**
 * The list as the lines the save reads, "km, name", one per km. Empty km
 * are blank lines, so each line's number is its km + 1; trailing empty km
 * are left off, as the list ends at its last landmark.
 */
const textFrom = (names: readonly string[]) => {
  const lines = names.map((name, km) =>
    name.trim() ? `${km}, ${name.trim()}` : "",
  );
  while (lines.length > 0 && !lines.at(-1)) lines.pop();
  return lines.join("\n");
};

/**
 * One of the matrix's two lists as a small table, a row per km: the km,
 * fixed by the row, and the landmark there (the known places offered). Add
 * landmark adds the next km; Enter goes to the next km, adding one at the
 * end. × clears a km, or removes the last one, so the km below never shift.
 * The table scrolls inside 384px. On a wide screen the two lists sit side by
 * side on one grid (subgrid), so their titles, tables and km rows line up.
 */
function MatrixList({
  name,
  label,
  hint,
  text,
  problems,
  unknown,
  placesId,
}: {
  name: string;
  label: string;
  hint: string;
  text: string;
  problems: readonly MatrixProblem[];
  /** Names the save found aren't places yet: their rows are marked. */
  unknown: readonly string[];
  placesId: string;
}) {
  const [names, setNames] = useState<string[]>(() => namesFrom(text));
  // The km to focus once the rows have rendered: a new one at the end.
  const focusKm = useRef<number | undefined>(undefined);
  const list = useRef<HTMLOListElement>(null);
  const headingId = useId();
  // Every check left is about the whole list (the km can't be mistyped), so
  // rows are marked only for a landmark that isn't a place yet.
  const notPlaces = new Set(unknown.map((each) => each.trim().toLowerCase()));
  const input = (km: number) =>
    list.current?.querySelectorAll<HTMLInputElement>("input")[km];

  useEffect(() => {
    if (focusKm.current === undefined) return;
    input(focusKm.current)?.focus();
    focusKm.current = undefined;
  }, [names]);

  const setName = (km: number, value: string) =>
    setNames((all) => all.map((old, i) => (i === km ? value : old)));
  const addKm = () => {
    focusKm.current = names.length;
    setNames((all) => [...all, ""]);
  };
  const clearOrRemove = (km: number) =>
    setNames((all) =>
      km === all.length - 1 && all.length > 1
        ? all.slice(0, -1)
        : all.map((old, i) => (i === km ? "" : old)),
    );
  const onEnter = (event: KeyboardEvent<HTMLInputElement>, km: number) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (km === names.length - 1) addKm();
    else input(km + 1)?.focus();
  };

  // The same three columns in the header and every row: km, landmark, ×.
  const columns = "grid grid-cols-[3.5rem_1fr_2.75rem] items-center gap-2";
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2 md:row-span-5 md:grid md:grid-rows-subgrid md:gap-y-2"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={headingId} className="secondary font-bold">
          {label}
        </h3>
        <p className="caption shrink-0 text-muted">
          km 0 to {names.length - 1}
        </p>
      </div>
      <p className="caption text-muted">{hint}</p>
      <input type="hidden" name={name} value={textFrom(names)} />
      <div className="self-start overflow-hidden rounded-control border border-line">
        <div
          aria-hidden="true"
          className={cx(
            columns,
            "caption border-b border-line bg-ground px-3 py-1.5 font-semibold text-muted",
          )}
        >
          <span>km</span>
          <span className="pl-3">Landmark</span>
        </div>
        <ol ref={list} className="max-h-96 overflow-y-auto bg-surface">
          {names.map((value, km) => {
            const error = notPlaces.has(value.trim().toLowerCase());
            const last = km === names.length - 1 && names.length > 1;
            return (
              <li
                key={km}
                className={cx(
                  columns,
                  "border-b border-divider px-3 py-1.5 last:border-0",
                )}
              >
                <span className="body text-muted tabular-nums">{km}</span>
                <input
                  aria-label={`Landmark at km ${km}`}
                  aria-invalid={error || undefined}
                  list={placesId}
                  value={value}
                  onChange={(event) => setName(km, event.target.value)}
                  onKeyDown={(event) => onEnter(event, km)}
                  className={cx(
                    "body min-h-tap w-full min-w-0 rounded-control border-(length:--border-mid) bg-ground px-3",
                    error ? "border-error" : "border-line",
                  )}
                />
                <button
                  type="button"
                  aria-label={
                    last ? `Remove km ${km}` : `Clear the landmark at km ${km}`
                  }
                  onClick={() => clearOrRemove(km)}
                  className="flex size-11 cursor-pointer items-center justify-center rounded-control hover:bg-ground"
                >
                  <IconSvg svg={close} size={18} tone="muted" />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {/* Kept in the grid when empty, so both lists stay level. */}
      <ul className="small flex flex-col gap-0.5 text-error">
        {problems.map((problem) => (
          <li key={problem.message}>{problem.message}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={addKm}
        className="secondary flex min-h-tap cursor-pointer items-center gap-1.5 self-start font-bold text-action"
      >
        <IconSvg svg={add} size={20} tone="action" />
        Add km {names.length}
      </button>
    </section>
  );
}
