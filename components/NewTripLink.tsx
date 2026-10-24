"use client";

// The trip page's way back to an empty search. Back keeps both fields; this
// clears them (decided 2026-10-24). It sits on the civic TripHeader.
import Link from "next/link";

import { requestNewTrip } from "./new-trip";

export function NewTripLink() {
  return (
    <Link
      href="/"
      onClick={requestNewTrip}
      className="action inline-flex min-h-tap items-center self-start text-on-fill"
    >
      New trip
    </Link>
  );
}
