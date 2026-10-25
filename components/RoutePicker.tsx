"use client";

// Picking between routes that serve a trip (board 8, decision 0012). The
// cards are rendered on the server as radios of one group; this only hears
// which is checked, draws that route's trip on the map, and keeps it in the
// address (?route=9) so a shared link opens on it.
import { useEffect, useRef, type ReactNode } from "react";

import { showTrip, type ShownTrip } from "./map-trip";
import { addressFor, pickedRoute } from "./route-pick";

type RoutePickerProps = {
  /** Each route's trip for the map, cheapest first, as the cards are. */
  trips: ShownTrip[];
  /** The cards, each a radio named "route" with its LPTRP number as value. */
  children: ReactNode;
};

/**
 * The checked radio is the only state: the address follows it, and the map
 * draws its trip.
 */
export function RoutePicker({ trips, children }: RoutePickerProps) {
  const group = useRef<HTMLFieldSetElement>(null);
  const served = trips.map((trip) => trip.lptrpNo);
  const draw = (lptrpNo: number | undefined) =>
    showTrip(trips.find((trip) => trip.lptrpNo === lptrpNo));

  // On arrival, and each time Next.js shows the page again: the server
  // checked the cheapest, so check the one the address picks, if another,
  // and draw it. Off the map when the page goes or hides.
  useEffect(() => {
    const picked = pickedRoute(
      window.location.search,
      trips.map((trip) => trip.lptrpNo),
    );
    const radio = group.current?.querySelector<HTMLInputElement>(
      `input[value="${picked}"]`,
    );
    if (radio) radio.checked = true;
    showTrip(trips.find((trip) => trip.lptrpNo === picked));
    return () => showTrip(undefined);
  }, [trips]);

  return (
    <fieldset
      ref={group}
      onChange={(event) => {
        // The change comes up from the radio that was checked.
        const radio: EventTarget = event.target;
        if (!(radio instanceof HTMLInputElement)) return;
        const picked = Number(radio.value);
        draw(picked);
        window.history.replaceState(
          null,
          "",
          addressFor(window.location.href, picked, served),
        );
      }}
      className="flex flex-col gap-3"
    >
      <legend className="sr-only">Routes for this trip</legend>
      {children}
    </fieldset>
  );
}
