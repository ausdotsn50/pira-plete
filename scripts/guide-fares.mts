// Compares a route in data/ with its LTFRB fare guide (docs/route-data-sop.md,
// step 6), for scripts/fare-check.mts. Every fare and km comes from the app's
// own functions in lib/, so this checks what a commuter sees.
import { forwardKm, shortestForwardPass, tripBetween } from "../lib/distance";
import { addOnFares, fare } from "../lib/fare";
import { formatPeso } from "../lib/money";
import { toMetre, type StandInPin } from "../lib/route-line";
import type {
  FarePeriod,
  Place,
  Route,
  RouteStop,
  VehicleClass,
} from "../lib/schema";
import { centavos, type Centavos, type Km } from "../lib/types";
import { guidePlaceId } from "./guide-places.mts";

export type GuideRow = {
  km: number;
  landmark: string;
  /** In pesos, as printed: "20.75". */
  regular_printed: string;
  discounted_printed: string;
};

/** A guide of fare-matrices/guides.json, with only what the checks read. */
export type FareGuide = {
  plate: string;
  lptrp_no: number | null;
  vehicle_class: string;
  /** The printed lines that give the rate. */
  computation: string[];
  directions: { rows: GuideRow[] }[];
};

export type RouteData = {
  route: Pick<Route, "lptrp_no" | "circuit_km">;
  stops: readonly RouteStop[];
};

const toCentavos = (pesos: string): Centavos =>
  centavos(Math.round(Number(pesos) * 100));

/**
 * The rate a guide prints. It is read from the guide each time and never goes
 * into data/fares.json: the app must not use a 2022 rate.
 */
function printedRate({ plate, computation }: FareGuide) {
  const read = (pattern: RegExp) =>
    computation.flatMap((line) => pattern.exec(line)?.[1] ?? []);
  const [baseKm] = read(/^First \w+ \((\d+)\) kilometers/);
  const [regularBase, discountedBase] = read(
    /^First .* kilometers = P ?([\d.]+)$/,
  );
  const [regularPerKm, discountedPerKm] = read(
    /^Succeeding kilometers = Additional P ?([\d.]+) per kilometer$/,
  );
  const [step] = read(/nearest (\d+) centavos/);
  if (
    !baseKm ||
    !regularBase ||
    !discountedBase ||
    !regularPerKm ||
    !discountedPerKm ||
    !step
  ) {
    throw new Error(`Can't read the rate printed on guide ${plate}`);
  }
  return {
    base_km: Number(baseKm),
    rounding_step: centavos(Number(step)),
    regular: {
      base: toCentavos(regularBase),
      per_km: toCentavos(regularPerKm),
    },
    discounted: {
      base: toCentavos(discountedBase),
      per_km: toCentavos(discountedPerKm),
    },
  };
}

/**
 * Fares that a guide prints wrong. A fare here is reported apart from the
 * problems, and only when it has exactly this printed fare: any other wrong
 * fare on the same row is still a problem. `plates` is missing when more than
 * a few guides of the vehicle type have the error.
 */
const KNOWN_PRINT_ERRORS: {
  vehicle_class: string;
  plates?: string[];
  km: number;
  printed: string;
  /** What the printed rate gives. */
  correct: string;
}[] = [
  // On most of the aircon modern guides, in one of the two directions.
  {
    vehicle_class: "aircon_modern_puj",
    km: 5,
    printed: "16.20",
    correct: "16.25",
  },
  // New Kawayan, route 6: the discounted fare.
  {
    vehicle_class: "aircon_modern_puj",
    plates: ["GAV2679"],
    km: 15.6,
    printed: "31.25",
    correct: "31.50",
  },
  // Tagpuro, route 11: both fares.
  {
    vehicle_class: "aircon_modern_puj",
    plates: ["GAV2674"],
    km: 17.4,
    printed: "43.75",
    correct: "43.50",
  },
  {
    vehicle_class: "aircon_modern_puj",
    plates: ["GAV2674"],
    km: 17.4,
    printed: "35.00",
    correct: "34.75",
  },
  // Manlurip, route 3: the discounted fare, on both copies of the guide.
  {
    vehicle_class: "traditional_puj",
    plates: ["AXA9498", "900807"],
    km: 10.2,
    printed: "20.75",
    correct: "18.50",
  },
];

/** A ride between two landmarks, and what it costs. */
export type RideFare = {
  from: string;
  to: string;
  km: Km;
  regular: Centavos;
  discounted: Centavos;
};

/** A guide's landmark as the route's stops in data/ should have it. */
type GuideStop = Pick<
  RouteStop,
  "place_id" | "chainage_km" | "printed_direction" | "printed_km"
> & { landmark: string };

/**
 * The guide's two directions as one loop from km 0, starting at the place
 * where the route starts. Undefined when no direction starts there.
 */
function guideLoop(guide: FareGuide, startPlaceId: string | undefined) {
  const inbound = guide.directions.find(
    ({ rows }) => rows[0] && guidePlaceId(rows[0].landmark) === startPlaceId,
  )?.rows;
  const outbound = guide.directions.find(({ rows }) => rows !== inbound)?.rows;
  if (!inbound || !outbound) return undefined;

  const inboundKm = inbound.at(-1)!.km;
  // A direction's last row is the other direction's first one, so it is left
  // out. Whole metres, so 3.9 + 1 is 4.9.
  const stopsOf = (
    rows: GuideRow[],
    printed_direction: GuideStop["printed_direction"],
    startKm: number,
  ): GuideStop[] =>
    rows.slice(0, -1).map((row) => ({
      place_id: guidePlaceId(row.landmark),
      chainage_km: toMetre(startKm + row.km),
      printed_direction,
      printed_km: row.km,
      landmark: row.landmark,
    }));
  return {
    inbound,
    outbound,
    circuitKm: toMetre(inboundKm + outbound.at(-1)!.km),
    stops: [
      ...stopsOf(inbound, "inbound", 0),
      ...stopsOf(outbound, "outbound", inboundKm),
    ],
  };
}

/**
 * Whether two guides of a route list the same landmarks, so that their km can
 * be compared. Two guides of one route can take different streets.
 */
export function sameLandmarks(a: FareGuide, b: FareGuide): boolean {
  const landmarks = (guide: FareGuide) =>
    new Set(
      guide.directions.flatMap(({ rows }) =>
        rows.map((row) => guidePlaceId(row.landmark)),
      ),
    );
  const ofB = landmarks(b);
  const ofA = landmarks(a);
  return ofA.size === ofB.size && [...ofA].every((id) => ofB.has(id));
}

/**
 * Compares the km of every landmark with the guide, and every fare the guide
 * prints with the fare that its own rate gives for the km in data/. The km are
 * compared on their own because every fare up to 4 km is the same.
 */
export function checkGuide({
  route,
  stops,
  guide,
}: RouteData & { guide: FareGuide }): {
  problems: string[];
  /** The known print errors on this guide, which are not problems. */
  printErrors: string[];
  /** Each landmark from the start of its direction, at the printed rate. */
  fares: RideFare[];
} {
  const problems: string[] = [];
  const printErrors: string[] = [];
  const fares: RideFare[] = [];

  const loop = guideLoop(guide, stops[0]?.place_id);
  if (!loop) {
    problems.push(
      `No direction of the guide starts at ${stops[0]?.place_id}, the start of the route`,
    );
    return { problems, printErrors, fares };
  }

  // --- The km ---

  const sameStop = (a: Omit<GuideStop, "landmark">, b: typeof a) =>
    a.place_id === b.place_id && a.printed_direction === b.printed_direction;
  if (route.circuit_km !== loop.circuitKm) {
    problems.push(
      `The loop is ${route.circuit_km} km in the data, and ${loop.circuitKm} km by the guide`,
    );
  }
  for (const expected of loop.stops) {
    const name = `${expected.landmark} (${expected.printed_direction})`;
    const stop = stops.find((candidate) => sameStop(candidate, expected));
    if (!stop) {
      problems.push(`${name} is in the guide and not in the data`);
      continue;
    }
    if (stop.chainage_km !== expected.chainage_km) {
      problems.push(
        `${name} is at km ${stop.chainage_km} of the route, and at km ${expected.chainage_km} by the guide`,
      );
    }
    if (stop.printed_km !== expected.printed_km) {
      problems.push(
        `${name} is written as km ${stop.printed_km} of its direction, and the guide prints km ${expected.printed_km}`,
      );
    }
  }
  for (const stop of stops) {
    if (!loop.stops.some((expected) => sameStop(stop, expected))) {
      problems.push(
        `${stop.place_id} (${stop.printed_direction}) is in the data and not in the guide`,
      );
    }
  }

  // --- The printed fares ---

  const rate = printedRate(guide);
  const kmInData = (landmark: string, direction: string) =>
    stops.find(
      (stop) =>
        stop.place_id === guidePlaceId(landmark) &&
        stop.printed_direction === direction,
    )?.chainage_km;
  for (const [direction, rows, next] of [
    ["inbound", loop.inbound, "outbound"],
    ["outbound", loop.outbound, "inbound"],
  ] as const) {
    const from = rows[0]!.landmark;
    const fromKm = kmInData(from, direction);
    for (const row of rows.slice(1)) {
      // The last row is where the other direction starts.
      const toKm = kmInData(
        row.landmark,
        row === rows.at(-1) ? next : direction,
      );
      // Already a problem above: the data doesn't have this landmark.
      if (fromKm === undefined || toKm === undefined) continue;
      const rideKm = forwardKm(
        fromKm,
        toKm,
        route.circuit_km ?? loop.circuitKm,
      );
      const landmarkFare = {
        from,
        to: row.landmark,
        km: rideKm,
        ...addOnFares(rate, rideKm),
      };
      fares.push(landmarkFare);
      for (const kind of ["regular", "discounted"] as const) {
        const printed = row[`${kind}_printed`];
        const given = landmarkFare[kind];
        if (toCentavos(printed) === given) continue;
        const known = KNOWN_PRINT_ERRORS.some(
          (error) =>
            error.vehicle_class === guide.vehicle_class &&
            (error.plates?.includes(guide.plate) ?? true) &&
            error.km === row.km &&
            error.printed === printed &&
            toCentavos(error.correct) === given,
        );
        (known ? printErrors : problems).push(
          `${from} to ${row.landmark}, ${kind}: the guide prints ₱${printed}, and the printed rate gives ${formatPeso(given)} for ${rideKm} km`,
        );
      }
    }
  }
  return { problems, printErrors, fares };
}

/** What the app reads besides the route, and the date it picks the rate by. */
export type AppData = {
  /** The vehicle type whose rate gives the fares. */
  vehicleClass: VehicleClass;
  places: readonly Place[];
  /** Where the landmarks with no pin are, to judge a wrong-way trip as the app does. */
  standIns?: readonly StandInPin[];
  periods: readonly FarePeriod[];
  /** YYYY-MM-DD in Manila. */
  tripDate: string;
};

export const nameIn = (places: readonly Place[], id: string) =>
  places.find((place) => place.id === id)?.name ?? id;

const bothFares = (of: { regular: Centavos; discounted: Centavos }) =>
  `${formatPeso(of.regular)} and ${formatPeso(of.discounted)}`;

/**
 * Both fares at the current rate for every pair of landmarks, each way. Each
 * must be what the rate's formula gives for the km in the guide: a whole km
 * comes from the table in data/fares.json, so a wrong row shows up too. A
 * backward trip is only counted, because the app gives it no fare.
 */
export function checkPairs({
  route,
  stops,
  guide,
  places,
  standIns = [],
  periods,
  tripDate,
  vehicleClass,
}: RouteData & AppData & { guide: FareGuide }): {
  problems: string[];
  rides: RideFare[];
  wrongWay: number;
} {
  const problems: string[] = [];
  const rides: RideFare[] = [];
  let wrongWay = 0;

  const loop = guideLoop(guide, stops[0]?.place_id);
  // checkGuide says what is wrong with a route like this.
  if (!loop || !route.circuit_km) return { problems, rides, wrongWay };
  const guideStops = loop.stops.map((stop) => ({
    ...stop,
    lptrp_no: route.lptrp_no,
    matrix_plate: guide.plate,
  }));

  const placeIds = [...new Set(stops.map((stop) => stop.place_id))];
  for (const fromId of placeIds) {
    for (const toId of placeIds) {
      const trip = tripBetween(
        stops,
        route.circuit_km,
        [...places, ...standIns],
        fromId,
        toId,
      );
      if (!trip) continue;
      if (trip.kind === "wrongWay") {
        wrongWay += 1;
        continue;
      }
      const from = nameIn(places, fromId);
      const to = nameIn(places, toId);
      const { rideKm } = trip.pass;
      const price = fare(periods, rideKm, vehicleClass, tripDate);
      if (!price) {
        problems.push(
          `${from} to ${to}: no rate for ${rideKm} km on ${tripDate}`,
        );
        continue;
      }
      const { regular, discounted, period } = price;
      rides.push({ from, to, km: rideKm, regular, discounted });

      const guideKm = shortestForwardPass(
        guideStops,
        loop.circuitKm,
        fromId,
        toId,
      )?.rideKm;
      if (guideKm === undefined) continue;
      const byGuide = addOnFares(period, guideKm);
      if (byGuide.regular !== regular || byGuide.discounted !== discounted) {
        problems.push(
          `${from} to ${to}: ${bothFares(price)} for ${rideKm} km, and the guide's ${guideKm} km gives ${bothFares(byGuide)}`,
        );
      }
    }
  }
  return { problems, rides, wrongWay };
}
