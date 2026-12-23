"use client";

// Picking between the options that serve a trip. The cards are rendered on
// the server as radios of one group; this only hears which is checked, draws
// that option's trip on the map, and keeps it in the address
// (?route=9-traditional) so a shared link opens on it.
import { useEffect, useRef, type ReactNode } from "react";

import { showTrip, type ShownRide } from "./map-trip";
import { addressFor, pickedRoute } from "./route-pick";

/** One option's trip for the map, and its key (optionKey). */
type PickedTrip = {
  key: string;
  route: { lptrp_no: number };
  trip: ShownRide;
};

type RoutePickerProps = {
  /** Each option's trip for the map, cheapest first, as the cards are. */
  trips: PickedTrip[];
  /** The cards, each a radio named "route" with its option key as value. */
  children: ReactNode;
};

/**
 * The checked radio is the only state: the address follows it, and the map
 * draws its trip.
 */
export function RoutePicker({ trips, children }: RoutePickerProps) {
  const group = useRef<HTMLFieldSetElement>(null);
  const draw = (key: string | undefined) =>
    showTrip(trips.find((each) => each.key === key)?.trip);

  // On arrival, and each time Next.js shows the page again: the server
  // checked the cheapest, so check the one the address picks, if another,
  // and draw it. Off the map when the page goes or hides.
  useEffect(() => {
    const picked = pickedRoute(window.location.search, trips);
    const radio = group.current?.querySelector<HTMLInputElement>(
      `input[value="${picked}"]`,
    );
    if (radio) radio.checked = true;
    showTrip(trips.find((each) => each.key === picked)?.trip);
    return () => showTrip(undefined);
  }, [trips]);

  return (
    <fieldset
      ref={group}
      onChange={(event) => {
        // The change comes up from the radio that was checked.
        const radio: EventTarget = event.target;
        if (!(radio instanceof HTMLInputElement)) return;
        const picked = radio.value;
        draw(picked);
        window.history.replaceState(
          null,
          "",
          addressFor(window.location.href, picked, trips),
        );
      }}
      className="flex flex-col gap-3"
    >
      <legend className="sr-only">Options for this trip</legend>
      {children}
    </fieldset>
  );
}
