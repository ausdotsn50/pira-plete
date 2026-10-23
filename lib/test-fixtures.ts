// Valid records shaped like the JSON in data/, for tests. Each test copies one
// and breaks a single field, so a failure points at exactly that field.
import type * as z from "zod";

import type { RawDataset } from "./dataset";
import type {
  FarePeriodSchema,
  PlaceSchema,
  RouteLineSchema,
  RouteSchema,
  RouteStopSchema,
} from "./schema";
import { centavos, km, type Centavos, type Km } from "./types";

export const route7 = {
  lptrp_no: 7,
  name: "Tacloban City – Marasbaras",
  slug: "marasbaras",
  vehicle_class: "traditional_puj",
  lptrp_mode: "PUJ Class 2",
  authorized_units: 56,
  official_length_km: 14.22,
  street_sequence: [
    "Marasbaras-Palo Border",
    "Tabuan National Highway",
    "Real Street",
    "Justice Romualdez Street",
    "Rizal Avenue",
    "Avenida Veteranos",
    "Real Street",
    "Tabuan National Highway",
    "Marasbaras-Palo Border",
  ],
  circuit_km: 14,
  franchise_cases: ["VIII-2019-0147"],
  flags: ["The matrix circuit is 14 km; the LPTRP gives 14.22 km."],
} satisfies z.input<typeof RouteSchema>;

export const places = [
  { id: "nia", name: "NIA" },
  {
    id: "robinsons",
    name: "Robinsons",
    coords: { lat: 11.2213, lng: 125.0016, source: "manual" },
  },
  { id: "savemore", name: "Savemore", names_seen: ["Savemore Market"] },
] satisfies z.input<typeof PlaceSchema>[];

// Inbound starts at NIA (km 0 on the loop); outbound starts at Savemore (km 7).
export const route7Stops = [
  {
    lptrp_no: 7,
    place_id: "nia",
    chainage_km: 0,
    printed_direction: "inbound",
    printed_km: 0,
    matrix_plate: "084402",
  },
  {
    lptrp_no: 7,
    place_id: "robinsons",
    chainage_km: 2,
    printed_direction: "inbound",
    printed_km: 2,
    matrix_plate: "084402",
  },
  {
    lptrp_no: 7,
    place_id: "savemore",
    chainage_km: 7,
    printed_direction: "outbound",
    printed_km: 0,
    matrix_plate: "084402",
  },
  {
    lptrp_no: 7,
    place_id: "robinsons",
    chainage_km: 12,
    printed_direction: "outbound",
    printed_km: 5,
    matrix_plate: "084402",
  },
] satisfies z.input<typeof RouteStopSchema>[];

/** Rounds to the nearest 25 centavos (₱0.25), as the LTFRB fare guides do. */
export const round25 = (amount: number): Centavos =>
  centavos(Math.round(amount / 25) * 25);

/**
 * The LTFRB add-on formula, for tests only: the base fare covers the first
 * baseKm, then per_km is added for every km after, and the total is rounded.
 * The discounted fare has its own rates, so the discount comes before the
 * rounding. The app never uses this: fares come from the printed tables.
 */
export const addOnFare = (
  rates: { base: number; per_km: number },
  baseKm: number,
  distance: Km,
): Centavos =>
  round25(rates.base + rates.per_km * Math.max(0, distance - baseKm));

type FareRowJson = { km: number; regular: number; discounted: number };

// Add-on rates of 2026-09-28: ₱14.00 for the first 4 km, then ₱2.00 a km;
// discounted ₱11.20 + ₱1.60 a km.
export const fares2026 = {
  id: "trad-2026-09-28",
  vehicle_class: "traditional_puj",
  effective_from: "2026-09-28",
  source: "LTFRB PUJ General Fare Guide effective 2026-09-28",
  table_origin: "transcribed",
  base_km: 4,
  rounding_step: 25,
  regular: { base: 1400, per_km: 200 },
  discounted: { base: 1120, per_km: 160 },
  // Plain numbers, as in the JSON: the schema brands them when it parses.
  table: Array.from({ length: 50 }, (_, i): FareRowJson => ({
    km: i + 1,
    regular: addOnFare({ base: 1400, per_km: 200 }, 4, km(i + 1)),
    discounted: addOnFare({ base: 1120, per_km: 160 }, 4, km(i + 1)),
  })),
} satisfies z.input<typeof FarePeriodSchema>;

// A there-and-back line that passes T8 to T11: 7 km north from 2 km south of
// the Robinsons pin, about 22 m across, and 7 km back (14.02 km in all).
// Robinsons is at km 2 going north and km 12.02 coming back.
export const route7Line = {
  type: "Feature",
  properties: {
    lptrp_no: 7,
    path_source: "router_guess",
    path_confidence: "checked_by_eye",
    streets: [
      {
        lptrp_name: "Tabuan National Highway",
        osm_name: "Tacloban-Baybay South Road",
        from_km: 0,
        to_km: 2.5,
      },
      {
        lptrp_name: "Real Street",
        osm_name: "Real Street",
        from_km: 2.5,
        to_km: 6.5,
      },
      { lptrp_name: null, osm_name: "", from_km: 6.5, to_km: 6.56 },
      {
        lptrp_name: "Justice Romualdez Street",
        osm_name: "Justice Romualdez Street",
        from_km: 6.56,
        to_km: 6.8,
      },
      {
        lptrp_name: "Rizal Avenue",
        osm_name: "Rizal Avenue",
        from_km: 6.8,
        to_km: 7.1,
      },
      {
        lptrp_name: "Avenida Veteranos",
        osm_name: "Avenida Veteranos",
        from_km: 7.1,
        to_km: 7.5,
      },
      {
        lptrp_name: "Real Street",
        osm_name: "Real Street",
        from_km: 7.5,
        to_km: 11.5,
      },
      {
        lptrp_name: "Tabuan National Highway",
        osm_name: "Tacloban-Baybay South Road",
        from_km: 11.5,
        to_km: 14.02,
      },
    ],
  },
  geometry: {
    type: "LineString",
    coordinates: [
      [125.0016, 11.203314],
      [125.0016, 11.266266],
      [125.0018, 11.266266],
      [125.0018, 11.203314],
    ],
  },
} satisfies z.input<typeof RouteLineSchema>;

/** A complete route 7, as the data files would hold it. Each call is a fresh copy. */
export const completeDataset = (): RawDataset =>
  structuredClone({
    routes: [route7],
    places,
    routeStops: route7Stops,
    fares: [fares2026],
    lines: { "7.geojson": route7Line },
  });
