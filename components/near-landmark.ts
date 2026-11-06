"use client";

// The name beside "Current location". Only when the commuter already allowed
// location for this site: it never asks on load, and asking stays a tap on
// the row.
import { useEffect, useState } from "react";

import { nearestLandmark, type Landmark } from "@/lib/search";

export const LOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 60_000,
};

/** The place within 150 m of the commuter, if location is already allowed. */
export function useNearLandmark(
  landmarks: readonly Landmark[],
  enabled: boolean,
): Landmark | undefined {
  const [near, setNear] = useState<Landmark>();

  useEffect(() => {
    if (!enabled || !navigator.permissions || !navigator.geolocation) return;
    let current = true;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((permission) => {
        if (!current || permission.state !== "granted") return;
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            if (!current) return;
            setNear(
              nearestLandmark(landmarks, {
                lat: coords.latitude,
                lng: coords.longitude,
              }),
            );
          },
          undefined,
          LOCATION_OPTIONS,
        );
      })
      // Some browsers can't answer for location: the row just offers the tap.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [landmarks, enabled]);

  return enabled ? near : undefined;
}
