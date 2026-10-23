import { km, type Km } from "./types";

export type LatLng = { lat: number; lng: number };

// The Earth's mean radius.
const EARTH_RADIUS_KM = 6371.0088;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * The straight-line distance between two points over the Earth's surface
 * (the haversine formula). A road between them is never shorter.
 */
export function distanceKm(a: LatLng, b: LatLng): Km {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) *
      Math.cos(radians(b.lat)) *
      Math.sin(dLng / 2) ** 2;
  return km(2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h)));
}
