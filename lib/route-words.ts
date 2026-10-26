// How a route is named and its vehicle described on a trip card (decision
// 0012). The full LPTRP name stays in the data, the accessible name and the
// details screen; these are the short words a commuter scans.
import type { Route } from "./schema";

/** Most LPTRP names start here; it tells a commuter nothing. */
const FROM_DOWNTOWN = /^Tacloban City\s+[–-]\s+/;

export type RouteTitle = {
  /** Where the route goes: "Marasbaras", "V&G Subdivision". */
  title: string;
  /** What tells it apart, on its own line: "via Apitong", "Phase 4, 4 Ext". */
  detail?: string;
};

/**
 * A route's name for a card: the destination, without "Tacloban City –",
 * with a "via" part or a closing list in brackets split off as its detail.
 * The phases are the only thing that tells routes 12 and 13 apart, so the
 * detail is never dropped. A name with more than one bracket (route 20) is
 * left whole until it has a short name of its own.
 */
export function routeTitle(name: string): RouteTitle {
  const rest = name.replace(FROM_DOWNTOWN, "");
  const via = /^(.+?)\s+(via\s+.+)$/.exec(rest);
  if (via) return { title: via[1]!, detail: via[2]! };
  const bracket = /^([^(]+?)\s*\(([^()]+)\)$/.exec(rest);
  if (bracket) {
    return {
      title: bracket[1]!,
      detail: bracket[2]!.replace(/\s*,\s*/g, ", "),
    };
  }
  return { title: rest };
}

/**
 * The vehicle a commuter looks for, by LPTRP mode: a PUJ Class 1 is a
 * multicab, a Class 2 a jeepney (Dina, 2026-10-25). Any other mode is named
 * as the LPTRP prints it.
 */
const VEHICLES: Record<string, string> = {
  "PUJ Class 1": "multicab",
  "PUJ Class 2": "jeepney",
};

/**
 * The route's vehicle in words, the colour first when it's known: "Jeepney",
 * "Yellow multicab". The colour is always a word, never a swatch alone.
 */
export function vehicleText(
  route: Pick<Route, "lptrp_mode" | "livery_colour">,
): string {
  const vehicle = VEHICLES[route.lptrp_mode] ?? route.lptrp_mode.toLowerCase();
  const text = route.livery_colour
    ? `${route.livery_colour} ${vehicle}`
    : vehicle;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The two kinds of vehicle the home's shortcuts open lists of. */
export type VehicleKind = "jeepney" | "multicab";

/** A route's kind of vehicle, by LPTRP mode; undefined for any other mode. */
export function vehicleKind(
  route: Pick<Route, "lptrp_mode">,
): VehicleKind | undefined {
  const vehicle = VEHICLES[route.lptrp_mode];
  return vehicle === "jeepney" || vehicle === "multicab" ? vehicle : undefined;
}
