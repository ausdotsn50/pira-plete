// Editing a route's plan (UC16): what an admin types, checked with the same
// schema as data/routes.json, with an error per field. The admin edits the
// 20 LPTRP routes only (decision 0015), so a route's number, its address on
// the app (slug) and its vehicle class are never typed: the class comes with
// the stops, from the fare matrix that proves it.
import { RouteSchema, type Route } from "../schema";

export type RouteFields = {
  name: string;
  lptrp_mode: string;
  authorized_units: string;
  official_length_km: string;
  /** One street per line, in LPTRP order, back to the start. */
  street_sequence: string;
};

export type FieldErrors<F> = Partial<Record<keyof F, string>>;

export type Parsed<T, F> =
  { ok: true; value: T } | { ok: false; errors: FieldErrors<F> };

const REQUIRED: (keyof RouteFields)[] = [
  "name",
  "lptrp_mode",
  "authorized_units",
  "official_length_km",
  "street_sequence",
];

/**
 * The route with the form's changes, keeping what the form doesn't show:
 * its number, slug, vehicle class, matrix circuit, franchise cases and flags.
 * No livery colour: on the road a route's colour often isn't distinct, so
 * its photos say what it looks like.
 */
export function parseRouteForm(
  fields: RouteFields,
  existing: Route,
): Parsed<Route, RouteFields> {
  const errors: FieldErrors<RouteFields> = {};
  for (const key of REQUIRED) {
    if (!fields[key]?.trim()) errors[key] = "Fill this in.";
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const streets = fields.street_sequence
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const result = RouteSchema.safeParse({
    ...existing,
    name: fields.name.trim(),
    lptrp_mode: fields.lptrp_mode.trim(),
    authorized_units: Number(fields.authorized_units),
    official_length_km: Number(fields.official_length_km),
    street_sequence: streets,
  });
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (key === "authorized_units")
        errors.authorized_units = "Use a whole number above 0.";
      else if (key === "official_length_km")
        errors.official_length_km = "Use a length in km above 0.";
      else if (key === "street_sequence")
        errors.street_sequence =
          "List at least 2 streets, ending where it starts: each LPTRP route is a loop.";
      else if (
        typeof key === "string" &&
        key in fields &&
        !errors[key as keyof RouteFields]
      )
        errors[key as keyof RouteFields] = issue.message;
    }
    return { ok: false, errors };
  }
  return { ok: true, value: result.data };
}

/** The form's fields for a stored route. */
export function routeFields(route: Route): RouteFields {
  return {
    name: route.name,
    lptrp_mode: route.lptrp_mode,
    authorized_units: String(route.authorized_units),
    official_length_km: String(route.official_length_km),
    street_sequence: route.street_sequence.join("\n"),
  };
}

/** Which of a route's fields an edit changed, in words, for the change log. */
export function changedFields(before: Route, after: Route): string[] {
  const WORDS: Partial<Record<keyof Route, string>> = {
    name: "name",
    lptrp_mode: "LPTRP class",
    authorized_units: "units allowed",
    official_length_km: "length",
    street_sequence: "streets",
  };
  return (Object.keys(WORDS) as (keyof Route)[])
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map((key) => WORDS[key]!);
}
