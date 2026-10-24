"use client";

// The trip page's way back to an empty search. Back keeps both fields; this
// clears them (decided 2026-10-24).
import { ButtonLink } from "./Button";
import { requestNewTrip } from "./new-trip";

export function NewTripLink() {
  return (
    <ButtonLink href="/" variant="text" onClick={requestNewTrip}>
      New trip
    </ButtonLink>
  );
}
