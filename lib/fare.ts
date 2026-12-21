// The LTFRB fare for a ride, at the exact km (ADR 0023). A whole km is a
// printed row of the table in data/fares.json. The table has no part km, so
// those are calculated from the same period's rates.
import type { FarePeriod, VehicleClass } from "./schema";
import { centavos, type Centavos, type Km } from "./types";

export type Fare = {
  regular: Centavos;
  discounted: Centavos;
  /** The LTFRB period the fare comes from, so a screen can show its source. */
  period: FarePeriod;
  /** Worked out for a part km, so no LTFRB table prints this fare. */
  calculated: boolean;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The LTFRB add-on formula: the base fare covers the first base_km, each km
 * after that adds per_km, and only the pesos are rounded, to the period's
 * step. The discounted fare has its own rates, so the discount comes before
 * the rounding. It gives the printed fare on every row of the tables.
 */
export const addOnFare = (
  period: { base_km: number; rounding_step: number },
  rates: { base: number; per_km: number },
  distance: Km,
): Centavos => {
  const exact =
    rates.base + rates.per_km * Math.max(0, distance - period.base_km);
  return centavos(
    Math.round(exact / period.rounding_step) * period.rounding_step,
  );
};

/** Both fares by the add-on formula, from the two rates of one period. */
export const addOnFares = (
  period: Pick<
    FarePeriod,
    "base_km" | "rounding_step" | "regular" | "discounted"
  >,
  distance: Km,
): Pick<Fare, "regular" | "discounted"> => ({
  regular: addOnFare(period, period.regular, distance),
  discounted: addOnFare(period, period.discounted, distance),
});

/**
 * The regular and discounted fare for a ride on a trip date (YYYY-MM-DD in
 * Manila, see manilaDate), from the latest period of the vehicle class that
 * has started on that date. Undefined when no period has started yet, or
 * when the ride is longer than the table's 50 km.
 */
export function fare(
  periods: readonly FarePeriod[],
  distance: Km,
  vehicleClass: VehicleClass,
  tripDate: string,
): Fare | undefined {
  if (!(distance > 0)) {
    throw new RangeError(`A fare needs a ride above 0 km, got ${distance}`);
  }
  if (!ISO_DATE.test(tripDate)) {
    throw new RangeError(
      `A trip date is written YYYY-MM-DD, got "${tripDate}"`,
    );
  }

  // A period runs until the next one of its class starts. Dates written
  // YYYY-MM-DD compare correctly as text.
  let current: FarePeriod | undefined;
  for (const period of periods) {
    if (period.vehicle_class !== vehicleClass) continue;
    if (period.effective_from > tripDate) continue;
    if (!current || period.effective_from > current.effective_from) {
      current = period;
    }
  }
  if (!current) return undefined;

  // One row for each km from 1, so the last row is the longest ride.
  const { table } = current;
  if (distance > table.length) return undefined;
  if (Number.isInteger(distance)) {
    const row = table.find((row) => row.km === distance);
    return (
      row && {
        regular: row.regular,
        discounted: row.discounted,
        period: current,
        calculated: false,
      }
    );
  }
  return {
    ...addOnFares(current, distance),
    period: current,
    calculated: true,
  };
}

/**
 * The period of the same vehicle class that started just before this one
 * (UC08's earlier rate), or undefined for the first one on record. Earlier
 * periods are kept, never overwritten, so past fares can be explained.
 */
export function earlierPeriod(
  periods: readonly FarePeriod[],
  period: FarePeriod,
): FarePeriod | undefined {
  let earlier: FarePeriod | undefined;
  for (const candidate of periods) {
    if (candidate.vehicle_class !== period.vehicle_class) continue;
    if (candidate.effective_from >= period.effective_from) continue;
    if (!earlier || candidate.effective_from > earlier.effective_from) {
      earlier = candidate;
    }
  }
  return earlier;
}

/**
 * The first period of a vehicle class that starts after the trip date, so
 * the screen can say "New rate takes effect on …" (UC08). Undefined when
 * none is scheduled.
 */
export function scheduledPeriod(
  periods: readonly FarePeriod[],
  vehicleClass: VehicleClass,
  tripDate: string,
): FarePeriod | undefined {
  let next: FarePeriod | undefined;
  for (const period of periods) {
    if (period.vehicle_class !== vehicleClass) continue;
    if (period.effective_from <= tripDate) continue;
    if (!next || period.effective_from < next.effective_from) next = period;
  }
  return next;
}
