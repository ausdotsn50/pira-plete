// Which route a trip page shows on the map, kept in its address as ?route=9
// so a shared link opens on the same route. No React here, so it can be
// tested on its own; RoutePicker.tsx wires it to the cards.

/**
 * The route the address picks, if it serves this trip; otherwise the first,
 * the cheapest. `served` is the routes' LPTRP numbers, cheapest first.
 */
export function pickedRoute(
  search: string,
  served: readonly number[],
): number | undefined {
  const asked = Number(new URLSearchParams(search).get("route"));
  return served.includes(asked) ? asked : served[0];
}

/** The address with the picked route in it; the cheapest needs none. */
export function addressFor(
  url: string,
  picked: number,
  served: readonly number[],
): string {
  const address = new URL(url);
  if (picked === served[0]) address.searchParams.delete("route");
  else address.searchParams.set("route", String(picked));
  return address.pathname + address.search + address.hash;
}
