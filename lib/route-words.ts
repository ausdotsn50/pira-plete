// How a route is named and its vehicle described on a trip card (decision
// 0012). The full LPTRP name stays in the data, the accessible name and the
// details screen; these are the short words a commuter scans.
import type { Route, VehicleClass } from "./schema";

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

const CLASS_WORDS: Record<VehicleClass, string> = {
  traditional_puj: "Traditional PUJ",
  modern_puj: "Modern PUJ",
};

/**
 * The route's vehicle, as far as the data knows: its fare class, "Traditional
 * PUJ", once a matrix proves it. Before that, the LPTRP's mode: "PUJ" (its
 * Class 1 or 2 is a size, not worth a commuter's attention) or "Premium mini
 * bus" (route 20). The LPTRP class can't say whether a jeepney, a multicab or
 * a mini bus runs it (routes 7, 10 and 11 are all "PUJ Class 2" and run one
 * of each, from photos taken 2026-10-26), so the kind of vehicle waits until
 * it's recorded per route.
 */
export function vehicleText(
  route: Pick<Route, "vehicle_class" | "lptrp_mode">,
): string {
  if (route.vehicle_class) return CLASS_WORDS[route.vehicle_class];
  if (/^PUJ\b/i.test(route.lptrp_mode)) return "PUJ";
  // "Premium Mini Bus (35 capacity)": the words, in sentence case, without
  // the capacity.
  const words = route.lptrp_mode.replace(/\s*\(.*\)\s*$/, "");
  return words.charAt(0) + words.slice(1).toLowerCase();
}
