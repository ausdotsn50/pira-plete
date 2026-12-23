// How a route is named and its vehicle described on a trip card. The full
// LPTRP name stays in the data, the accessible name and the details screen;
// these are the short words a commuter scans.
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
 * left whole.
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

/** "traditional PUJ": a vehicle type as its LTFRB fare guide names it. */
export const VEHICLE_WORDS: Record<VehicleClass, string> = {
  traditional_puj: "traditional PUJ",
  aircon_modern_puj: "aircon modern PUJ",
  non_aircon_modern_puj: "non-aircon modern PUJ",
};

/**
 * A section of the trip options (#51), in the glossary's words, and how
 * many routes it holds: "Traditional jeepney" and "2 routes".
 */
export function sectionHeading(vehicleClass: VehicleClass, routes: number) {
  return {
    title: {
      traditional_puj: "Traditional jeepney",
      aircon_modern_puj: "Aircon modern jeepney",
      non_aircon_modern_puj: "Non-aircon modern jeepney",
    }[vehicleClass],
    count: `${routes} ${routes === 1 ? "route" : "routes"}`,
  };
}

const sentenceCase = (words: string) =>
  words.charAt(0).toUpperCase() + words.slice(1);

/**
 * The route's vehicle, as far as the data knows: the vehicle types of its
 * fare guides, "Traditional PUJ, aircon modern PUJ", in the order of the
 * data, which says nothing about which type is more common. Before a guide
 * proves a type, the LPTRP's mode: "PUJ" (its Class 1 or 2 is a size, not
 * worth a commuter's attention) or "Premium mini bus" (route 20). The LPTRP
 * class can't say whether a jeepney, a multicab or a mini bus runs it
 * (routes 7, 10 and 11 are all "PUJ Class 2" and run one of each), and the
 * data doesn't record the kind of vehicle per route, so it's never named.
 */
export function vehicleText(
  route: Pick<Route, "fare_guides" | "lptrp_mode">,
): string {
  if (route.fare_guides.length > 0) {
    return sentenceCase(
      route.fare_guides
        .map((guide) => VEHICLE_WORDS[guide.vehicle_class])
        .join(", "),
    );
  }
  if (/^PUJ\b/i.test(route.lptrp_mode)) return "PUJ";
  // "Premium Mini Bus (35 capacity)": the words, in sentence case, without
  // the capacity.
  const words = route.lptrp_mode.replace(/\s*\(.*\)\s*$/, "");
  return sentenceCase(words.toLowerCase());
}
