// Which trip option a trip page shows on the map, kept in its address as
// ?route=9-traditional so a shared link opens on the same option. No React
// here, so it can be tested on its own; RoutePicker.tsx wires it to the cards.
import { findOption } from "@/lib/trip-options";

type Served = readonly { key: string; route: { lptrp_no: number } }[];

/**
 * The option the address picks, if it serves this trip; otherwise the first,
 * the cheapest. `served` is the trip's options, cheapest first. An address
 * from before vehicle types (?route=9) picks that route's cheapest option.
 */
export function pickedRoute(
  search: string,
  served: Served,
): string | undefined {
  const asked = new URLSearchParams(search).get("route") ?? "";
  return (findOption(served, asked) ?? served[0])?.key;
}

/** The address with the picked option in it; the cheapest needs none. */
export function addressFor(
  url: string,
  picked: string,
  served: Served,
): string {
  const address = new URL(url);
  if (picked === served[0]?.key) address.searchParams.delete("route");
  else address.searchParams.set("route", picked);
  return address.pathname + address.search + address.hash;
}
