"use client";

// The named places, once, for the search and Pick on map (decision 0014). They
// load the first time they're wanted, not on the first page load, and the
// screens keep working with their landmarks alone if the file can't be fetched.
import { useEffect, useState } from "react";

import { placeFromRow, type Landmark, type PlaceRow } from "@/lib/search";

let loading: Promise<Landmark[]> | undefined;
let loaded: Landmark[] = [];

/** Fetches the places, or hands back what's already been fetched. */
export function loadPlaces(): Promise<Landmark[]> {
  loading ??= fetch("/places")
    .then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      loaded = ((await response.json()) as PlaceRow[]).map(placeFromRow);
      return loaded;
    })
    .catch(() => {
      // Offline, or the fetch failed: try again next time they're wanted.
      loading = undefined;
      return [];
    });
  return loading;
}

/** The places, once `wanted` has been true: empty until they arrive. */
export function usePlaces(wanted: boolean): readonly Landmark[] {
  const [places, setPlaces] = useState<readonly Landmark[]>(loaded);
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    void loadPlaces().then((found) => {
      if (current) setPlaces(found);
    });
    return () => {
      current = false;
    };
  }, [wanted]);
  return places;
}
