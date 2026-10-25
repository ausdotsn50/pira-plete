"use client";

import { useEffect } from "react";

import { showTrip, type ShownTrip } from "./map-trip";

/**
 * Puts a trip on the map while its page shows; draws nothing itself. Next.js
 * hides a page it keeps for Back, which runs this effect's cleanup, so a
 * hidden trip page takes its trip off the map.
 */
export function MapTrip({ lptrpNo, stretch }: ShownTrip) {
  useEffect(() => {
    showTrip({ lptrpNo, stretch });
    return () => showTrip(undefined);
  }, [lptrpNo, stretch]);
  return null;
}
