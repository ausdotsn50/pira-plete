// The order trip options show in, and the fare sources under them (UC07).
// Kept out of the page so it can be tested.
import type { Fare } from "./fare";
import type { FarePeriod } from "./schema";

type Option = { route: { lptrp_no: number }; price?: Fare };

/**
 * Cheapest regular fare first; equal fares keep LPTRP order, so the list
 * never reshuffles between visits; a route with no fare yet goes last.
 */
export function cheapestFirst<T extends Option>(options: readonly T[]): T[] {
  return [...options].sort(
    (a, b) =>
      (a.price?.regular ?? Infinity) - (b.price?.regular ?? Infinity) ||
      a.route.lptrp_no - b.route.lptrp_no,
  );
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
