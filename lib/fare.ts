import type { FarePeriod, VehicleClass } from "./schema";
import type { Centavos, Km } from "./types";

export type Fare = {
  regular: Centavos;
  discounted: Centavos;
  /** The LTFRB period the fare comes from, so a screen can show its source. */
  period: FarePeriod;
};

/** Not written yet: the tests in fare.test.ts come first. */
export function fare(
  periods: readonly FarePeriod[],
  distance: Km,
  vehicleClass: VehicleClass,
  tripDate: string,
): Fare | undefined {
  throw new Error(
    `fare() is not written yet (${periods.length} periods, ${distance} km, ${vehicleClass}, ${tripDate})`,
  );
}
