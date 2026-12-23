// The streets and places of the route plan (LPTRP) on the map, shared by the
// scripts that draw a route: scripts/draw-road.mts, scripts/trace-route.mts
// and scripts/draft-pins.mts.

/** For each street of the route plan, the other names that the map gives it. */
export type StreetNames = Readonly<Record<string, readonly string[]>>;

// OpenStreetMap's names for each LPTRP street, as compared by normalize().
// The LPTRP's own name always matches; other names only once checked by eye.
export const STREETS: Readonly<Record<number, StreetNames>> = {
  7: {
    // OpenStreetMap names the whole road from Marasbaras to Real Street
    // "Tacloban-Baybay South Road"; the LPTRP calls this stretch Tabuan
    // National Highway. Same road, checked by eye.
    "Tabuan National Highway": ["Tacloban-Baybay South Road"],
    "Real Street": [],
    "Justice Romualdez Street": [],
    "Rizal Avenue": [],
    "Avenida Veteranos": [],
  },
  8: {
    "Sergio Osmeña Avenue": ["President Sergio Osmeña Avenue"],
    // No road is named Sabang Road on OpenStreetMap; Mendiola Boulevard joins
    // Osmeña Avenue, Veteranos and Quezon Boulevard where the LPTRP puts it.
    // To check by eye.
    "Sabang Road": ["Mendiola Boulevard"],
    "Avenida Veteranos": [],
    "Real Street": [],
    "Justice Romualdez Street": [],
    "Quezon Boulevard": [],
  },
  9: {
    // As on route 7: OpenStreetMap's Tacloban-Baybay South Road is the
    // LPTRP's Tabuan National Highway by Robinsons.
    "Tabuan National Highway": ["Tacloban-Baybay South Road"],
    "Real Street": [],
    "Justice Romualdez Street": [],
    "Rizal Avenue": [],
    "Avenida Veteranos": [],
  },
  10: {
    // OpenStreetMap names the LPTRP's one road by its stretches. To check by eye.
    "Picas-San Jose-DZR Airport Road": [
      "Airport Road",
      "San Jose Road",
      "Picas Road",
      "Purok 4 Burayan Road",
    ],
    // As on route 7: the stretch of Tacloban-Baybay South Road by Robinsons.
    "Real Street": ["Tacloban-Baybay South Road"],
    "Justice Romualdez Street": [],
    "Rizal Avenue": [],
    "Avenida Veteranos": [],
  },
};

// "Real St." and "Real Street" compare equal.
const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\bst\b/g, "street")
    .replace(/\bave\b/g, "avenue")
    .replace(/\bblvd\b/g, "boulevard")
    .replace(/\s+/g, " ")
    .trim();

/** The route plan's name for a street on the map, or null when it lists none. */
export function lptrpNameOf(
  streetNames: StreetNames,
  osm: string,
): string | null {
  const wanted = normalize(osm);
  if (!wanted) return null;
  for (const [lptrp, others] of Object.entries(streetNames)) {
    if ([lptrp, ...others].some((name) => normalize(name) === wanted)) {
      return lptrp;
    }
  }
  return null;
}

/**
 * Where the places of the route plan are, [longitude, latitude]. Each one
 * comes from the map, never from the km of a landmark.
 */
export const PLACES: Readonly<Record<string, [lng: number, lat: number]>> = {
  // Where the city boundary with Palo crosses the highway in OpenStreetMap.
  "Marasbaras-Palo Border": [125.003327, 11.19008],
  // The point of the highway nearest to OpenStreetMap's Robinsons Place
  // Tacloban (relation/16820706), as its accepted pin (ADR 0024).
  "Robinsons South": [125.008764, 11.207698],
  // OpenStreetMap's Tacloban New Bus Terminal.
  "New Bus Terminal": [124.98785, 11.23905],
  // The airport road at the terminal (OpenStreetMap Airport Lounge).
  "DZR Airport": [125.0253, 11.22695],
  // The hand pin.
  "Tagpuro Villa Sofia": [124.954919, 11.344751],
};
