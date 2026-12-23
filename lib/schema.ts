// Zod schemas for every record in data/. A record is checked on its own here;
// checks across files (does this stop's place exist?) are in dataset.ts.
// Records stay valid while a route is incomplete: completeness.ts decides
// whether a route has everything it needs to show.
import * as z from "zod";

import { centavos, km } from "./types";

// Lowercase words joined by hyphens, for example "robinsons-south".
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase words joined by hyphens");

const text = z.string().min(1);

const lptrpNo = z.int().min(1).max(20);

const distance = z.number().nonnegative().transform(km);
const length = z.number().positive().transform(km);
const money = z.int().nonnegative().transform(centavos);

// A record on OpenStreetMap, the map data behind the street map.
const osmId = z
  .string()
  .regex(/^(node|way|relation)\/\d+$/, "use node/123, way/123 or relation/123");

// The vehicle types that LTFRB sets a rate for, named as the fare guides
// name them (see "Vehicle type" in GLOSSARY.md).
export const VehicleClassSchema = z.enum([
  "traditional_puj",
  "aircon_modern_puj",
  "non_aircon_modern_puj",
]);
export type VehicleClass = z.infer<typeof VehicleClassSchema>;

// One LTFRB fare guide of a route: it proves that a fare is set for its
// vehicle type on the route (ADR 0017). All guides of a route list the same
// landmarks at the same km, so the route keeps one list of stops.
const RouteFareGuideSchema = z.strictObject({
  vehicle_class: VehicleClassSchema,
  plate: z
    .string()
    .regex(/^[A-Z0-9]+$/, "use the plate as printed, for example HVU429"),
  case_no: text,
});
export type RouteFareGuide = z.infer<typeof RouteFareGuideSchema>;

// From the LPTRP (LTFRB MC 2024-035), except circuit_km and fare_guides,
// which come from the LTFRB fare guides and are missing until one is
// entered. The LPTRP's "PUJ Class 1" or "Class 2" is a vehicle size, not a
// vehicle type, so the type is never guessed: a fare guide proves it.
export const RouteSchema = z
  .strictObject({
    lptrp_no: lptrpNo,
    name: text,
    slug,
    lptrp_mode: text,
    authorized_units: z.int().positive(),
    official_length_km: length,
    street_sequence: z.array(text).min(2),
    circuit_km: length.optional(),
    // One guide for each vehicle type, in the order they were entered. The
    // order says nothing about which type is more common.
    fare_guides: z.array(RouteFareGuideSchema).default([]),
    livery_colour: text.optional(),
    flags: z.array(text).default([]),
  })
  .superRefine((route, ctx) => {
    const types = route.fare_guides.map((guide) => guide.vehicle_class);
    types.forEach((type, i) => {
      if (types.indexOf(type) !== i) {
        ctx.addIssue({
          code: "custom",
          path: ["fare_guides", i, "vehicle_class"],
          message: `has a second ${type} guide: keep one guide for each vehicle type`,
        });
      }
    });

    // Each LPTRP route is a closed loop, so its street sequence starts and
    // ends at the same place. Where the LPTRP itself doesn't (route 1 starts
    // at "Kassel City Mindanao Drive" and ends at "Mindanao Drive"), it's
    // kept as written, never closed silently, and a flag must quote both
    // ends. Quoted, because one end can sit inside the other's name.
    const first = route.street_sequence[0]!;
    const last = route.street_sequence.at(-1)!;
    if (first === last) return;
    const explained = route.flags.some(
      (flag) => flag.includes(`"${first}"`) && flag.includes(`"${last}"`),
    );
    if (!explained) {
      ctx.addIssue({
        code: "custom",
        path: ["street_sequence"],
        message:
          "must start and end at the same place (each LPTRP route is a closed loop), or a flag must quote both ends",
      });
    }
  });
export type Route = z.infer<typeof RouteSchema>;

export const PlaceSchema = z.strictObject({
  id: slug,
  name: text,
  names_seen: z.array(text).default([]),
  // One object, so a source can't exist without coordinates or the reverse.
  coords: z
    .strictObject({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      // "draft": placed by a script and not yet accepted by eye (ADR 0018).
      // A route with a draft pin stays out of production (completeness.ts).
      source: z.enum(["manual", "survey", "draft"]),
    })
    .optional(),
  // Its record on the map, a link only: the pin stays the reference.
  osm_id: osmId.optional(),
});
export type Place = z.infer<typeof PlaceSchema>;

// A landmark on a route's fare-landmark matrix or LTFRB fare guide (ADR
// 0017). chainage_km is km along the whole loop from km 0; printed_direction
// and printed_km are exactly as printed, kept only to check data entry
// against the plate. A guide prints a terminal at a part km (8.8).
export const RouteStopSchema = z.strictObject({
  lptrp_no: lptrpNo,
  place_id: slug,
  chainage_km: distance,
  printed_direction: z.enum(["inbound", "outbound"]),
  printed_km: z.number().nonnegative(),
  matrix_plate: z
    .string()
    .regex(
      /^[A-Z0-9]+$/,
      "use the plate as printed, for example 084402 or HVP458",
    ),
});
export type RouteStop = z.infer<typeof RouteStopSchema>;

const RatesSchema = z.strictObject({
  base: money,
  per_km: money,
});

const FareRowSchema = z.strictObject({
  km: z.int().positive(),
  regular: money,
  discounted: money,
});

// One LTFRB fare guide for a vehicle class. A period runs until the next one
// for the same class starts, so there is no end date. Amounts are centavos.
export const FarePeriodSchema = z.strictObject({
  id: slug,
  vehicle_class: VehicleClassSchema,
  effective_from: z.iso.date(),
  source: text,
  table_origin: z.enum(["transcribed", "computed"]),
  // True until a person finds the same guide on the LTFRB website. A fare at
  // a provisional rate shows a Provisional tag.
  provisional: z.boolean(),
  base_km: z.int().positive(),
  rounding_step: z.int().positive().transform(centavos),
  regular: RatesSchema,
  discounted: RatesSchema,
  table: z
    .array(FareRowSchema)
    .length(50)
    .superRefine((rows, ctx) => {
      rows.forEach((row, i) => {
        if (row.km !== i + 1) {
          ctx.addIssue({
            code: "custom",
            message: `expected km ${i + 1}, got ${row.km}`,
            path: [i, "km"],
          });
        }
        if (row.discounted > row.regular) {
          ctx.addIssue({
            code: "custom",
            message: "discounted fare is higher than the regular fare",
            path: [i, "discounted"],
          });
        }
      });
    }),
});
export type FarePeriod = z.infer<typeof FarePeriodSchema>;

// GeoJSON positions are [longitude, latitude]. The ranges catch a swapped pair
// in Tacloban, where the latitude is about 11 and the longitude about 125.
const PositionSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

// A stretch of a route line on one street, km along the line. lptrp_name is
// the street as the LPTRP lists it, or null for a link it doesn't list;
// osm_name is OpenStreetMap's name, empty where the road has none.
const LineStreetSchema = z.strictObject({
  lptrp_name: text.nullable(),
  osm_name: z.string(),
  from_km: distance,
  to_km: distance,
});
export type LineStreet = z.infer<typeof LineStreetSchema>;

// One file per route: data/lines/<lptrp_no>.geojson.
export const RouteLineSchema = z.strictObject({
  type: z.literal("Feature"),
  properties: z.strictObject({
    lptrp_no: lptrpNo,
    path_source: z.enum(["router_guess", "ridden"]),
    path_confidence: z.enum(["router_guess", "checked_by_eye", "ridden"]),
    streets: z.array(LineStreetSchema).min(1),
  }),
  geometry: z.strictObject({
    type: z.literal("LineString"),
    coordinates: z.array(PositionSchema).min(2),
  }),
});
export type RouteLine = z.infer<typeof RouteLineSchema>;

// One photo of a route's vehicle, written by scripts/build-photos.mts from
// the original photos: the cleaned copy in public/, its size and which side
// of the vehicle it shows.
export const RoutePhotoSchema = z.strictObject({
  lptrp_no: lptrpNo,
  view: z.enum(["front", "side"]),
  /** 1 for the first photo of a view, 2 for the next. */
  n: z.int().min(1),
  /** Where the app loads it, under public/: "/photos/routes/r07-marasbaras-side.jpg". */
  src: z.string().regex(/^\/photos\/routes\/[a-z0-9-]+\.jpg$/),
  width: z.int().positive(),
  height: z.int().positive(),
});
export type RoutePhoto = z.infer<typeof RoutePhotoSchema>;

// Where a place is, as far as the map can tell: a transit app's second line,
// such as "Real Street, Barangay 66-A, Tacloban City". A part it can't tell is
// missing, never guessed.
const addressParts = {
  street: text.optional(),
  barangay: text.optional(),
  city: text.optional(),
};

// A named place on the map, from OpenStreetMap through our street map,
// written by scripts/osm-places.mts. Not a fare landmark: it has no matrix km
// of its own, so its ride comes from its point on the route.
export const OsmPlaceSchema = z.strictObject({
  /** Its record on the map, which also names it across rebuilds. */
  osm_id: osmId,
  name: text,
  /** What it is, as the map says: "pharmacy", "fast_food". */
  kind: text,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  /** The routes that pass within 400 m; none means no route serves it. */
  lptrp_nos: z.array(lptrpNo),
  ...addressParts,
});
export type OsmPlace = z.infer<typeof OsmPlaceSchema>;

export const OsmPlacesSchema = z.strictObject({
  attribution: text,
  licence: text,
  /** The date of the OpenStreetMap data in the street map. */
  osm_date: z.iso.date(),
  /**
   * OpenStreetMap's names for our own landmarks, confirmed by eye. `name` is
   * the one a linked landmark shows under, so a place reads the same on the map
   * and in the app; all of them are search names, not rows.
   */
  landmark_names: z.array(
    z.strictObject({
      place_id: slug,
      name: text.optional(),
      osm_names: z.array(text).min(1),
    }),
  ),
  /** Our own landmarks' addresses, from where their pins fall. */
  landmark_addresses: z
    .array(z.strictObject({ place_id: slug, ...addressParts }))
    .default([]),
  places: z.array(OsmPlaceSchema),
});
export type OsmPlaces = z.infer<typeof OsmPlacesSchema>;
