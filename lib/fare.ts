// The LTFRB fare for a ride, read from the printed tables in data/fares.json.
// Never computed: the add-on formula only checks those tables, in the tests.
import type { FarePeriod, VehicleClass } from "./schema";
import type { Centavos, Km } from "./types";

export type Fare = {
  regular: Centavos;
  discounted: Centavos;
  /** The LTFRB period the fare comes from, so a screen can show its source. */
  period: FarePeriod;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The regular and discounted fare for a ride of whole km on a trip date
 * (YYYY-MM-DD in Manila, see manilaDate), from the latest period of the
 * vehicle class that has started on that date. Undefined when no period has
 * started yet, or when the ride is longer than the table's 50 km.
 */
export function fare(
  periods: readonly FarePeriod[],
  distance: Km,
  vehicleClass: VehicleClass,
  tripDate: string,
): Fare | undefined {
  // How a partial km is charged is decided with board-anywhere, not here.
  if (!Number.isInteger(distance) || distance < 1) {
    throw new RangeError(
      `A fare needs a whole number of km, at least 1, got ${distance}`,
    );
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

  const row = current.table.find((row) => row.km === distance);
  if (!row) return undefined;

  return { regular: row.regular, discounted: row.discounted, period: current };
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
