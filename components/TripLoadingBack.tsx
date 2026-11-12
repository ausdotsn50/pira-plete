"use client";

// Back while a trip loads: the loading screen gets no props, so the trip's two
// places come from the address. Like the trip page's own Back, it returns to
// the search with both places filled.
import { useParams } from "next/navigation";

import { BackButton } from "./BackButton";

export function TripLoadingBack() {
  const { from, to } = useParams<{ from: string; to: string }>();
  return (
    <BackButton href={`/search?from=${from}&to=${to}`} label="Back to search" />
  );
}
