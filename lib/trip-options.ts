// The order trip options show in, their sections by vehicle type, and the
// fare sources under them (UC07). Kept out of the page so it can be tested.
import { fare, type Fare } from "./fare";
import type { FarePeriod, Route, VehicleClass } from "./schema";
import type { Km } from "./types";

type Option = {
  route: { lptrp_no: number };
  price?: Fare;
  /** Missing only on a route that has no fare for the trip. */
  vehicleClass?: VehicleClass;
};

/** The order of the vehicle types, used only to break a tie. */
const VEHICLE_ORDER: readonly VehicleClass[] = [
  "traditional_puj",
  "aircon_modern_puj",
  "non_aircon_modern_puj",
];
const vehicleOrder = (option: Option) =>
  option.vehicleClass === undefined
    ? VEHICLE_ORDER.length
    : VEHICLE_ORDER.indexOf(option.vehicleClass);

/**
 * Cheapest regular fare first; equal fares keep LPTRP order, then the order
 * of the vehicle types, so the list never reshuffles between visits; a route
 * with no fare yet goes last.
 */
export function cheapestFirst<T extends Option>(options: readonly T[]): T[] {
  return [...options].sort(
    (a, b) =>
      (a.price?.regular ?? Infinity) - (b.price?.regular ?? Infinity) ||
      a.route.lptrp_no - b.route.lptrp_no ||
      vehicleOrder(a) - vehicleOrder(b),
  );
}

/** The options of one vehicle type, cheapest first. */
export type VehicleSection<T> = {
  /** Missing for the routes that have no fare for the trip. */
  vehicleClass?: VehicleClass;
  options: T[];
};

/**
 * The options grouped by vehicle type (#51): the section that holds the
 * cheapest card first, and the cards cheapest first inside each section. A
 * type with no option has no section. The routes without a fare come last,
 * in a section of their own.
 */
export function byVehicleType<T extends Option>(
  options: readonly T[],
): VehicleSection<T>[] {
  const sections: VehicleSection<T>[] = [];
  // Cheapest first overall, so each section starts where its cheapest card
  // is, and the sections come in that order.
  for (const option of cheapestFirst(options)) {
    const section = sections.find(
      (each) => each.vehicleClass === option.vehicleClass,
    );
    if (section) section.options.push(option);
    else
      sections.push({ vehicleClass: option.vehicleClass, options: [option] });
  }
  return sections;
}

/**
 * The fare of each vehicle type on a route for a ride: one for each fare guide
 * whose type has a rate that has started on the trip date (ADR 0017). A type
 * without one gets no fare and no estimate, so it is left out.
 */
export function vehicleFares(
  route: Pick<Route, "fare_guides">,
  periods: readonly FarePeriod[],
  rideKm: Km,
  tripDate: string,
): { vehicleClass: VehicleClass; price: Fare }[] {
  return route.fare_guides.flatMap(({ vehicle_class: vehicleClass }) => {
    const price = fare(periods, rideKm, vehicleClass, tripDate);
    return price ? [{ vehicleClass, price }] : [];
  });
}

/**
 * Whether the fares differ, so the order says something: "cheapest first"
 * over two ₱16.00 fares would promise a choice that isn't there.
 */
export function faresDiffer(options: readonly Option[]): boolean {
  const regular = options.flatMap((option) =>
    option.price ? [option.price.regular] : [],
  );
  return new Set(regular).size > 1;
}

/** Each LTFRB period once, in the order the fares use them. */
export function farePeriods(options: readonly Option[]): FarePeriod[] {
  return [
    ...new Map(
      options.flatMap((option) =>
        option.price
          ? [[option.price.period.id, option.price.period] as const]
          : [],
      ),
    ).values(),
  ];
}

/** A vehicle type in an address: "/trip/savemore/nia/7/aircon-modern". */
export const VEHICLE_SLUGS: Record<VehicleClass, string> = {
  traditional_puj: "traditional",
  aircon_modern_puj: "aircon-modern",
  non_aircon_modern_puj: "non-aircon-modern",
};

/** The vehicle type of a slug in an address, if it is one. */
export const vehicleFromSlug = (slug: string): VehicleClass | undefined =>
  VEHICLE_ORDER.find((type) => VEHICLE_SLUGS[type] === slug);

/**
 * One trip option in an address: its route and vehicle type,
 * "7-aircon-modern" (#51). A route with no fare for the trip has no type:
 * "12".
 */
export const optionKey = (lptrpNo: number, vehicleClass?: VehicleClass) =>
  vehicleClass === undefined
    ? String(lptrpNo)
    : `${lptrpNo}-${VEHICLE_SLUGS[vehicleClass]}`;

/**
 * The option an address asks for among the trip's options, cheapest first:
 * the same key, or for an address from before vehicle types ("7"), the
 * cheapest option of that route. Undefined when it asks for none of them.
 */
export function findOption<
  T extends { key: string; route: { lptrp_no: number } },
>(options: readonly T[], asked: string): T | undefined {
  return (
    options.find((option) => option.key === asked) ??
    (/^\d+$/.test(asked)
      ? options.find((option) => String(option.route.lptrp_no) === asked)
      : undefined)
  );
}
