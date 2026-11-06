import type { Metadata } from "next";

import { BackButton } from "@/components/BackButton";
import { Icon } from "@/components/Icon";
import { PickOnMap } from "@/components/PickOnMap";
import { routeRepository } from "@/lib/data";
import { searchLandmarks } from "@/lib/search";

export const metadata: Metadata = { title: "Pick on map – Pira Plete" };

// Local development and Vercel previews also show routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/** Pick on map (UC01): a still pin over the map, and the landmark under it. */
export default function PickOnMapPage() {
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
  return (
    <PickOnMap
      landmarks={searchLandmarks(routeRepository, routes)}
      pin={<Icon name="location" size={44} tone="ink" />}
      back={
        <BackButton href="/search" label="Back to search" variant="plain" />
      }
    />
  );
}
