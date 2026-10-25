import type { Metadata } from "next";
import Link from "next/link";

import { BackButton } from "@/components/BackButton";
import { Icon } from "@/components/Icon";
import { MapSheet } from "@/components/MapSheet";
import { RouteList } from "@/components/RouteList";
import { routeRepository } from "@/lib/data";

export const metadata: Metadata = { title: "Routes – Pira Plete" };

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * Browse routes: every shown route, in a tall sheet over the map. The list is
 * in the page's HTML, so it works before and without the map.
 */
export default function RoutesPage() {
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
  const items = routes.map((route) => ({
    lptrpNo: route.lptrp_no,
    name: route.name,
    vehicleClass: route.vehicle_class,
    liveryColour: route.livery_colour,
    stopCount: new Set(
      routeRepository.routeStops(route).map((stop) => stop.place_id),
    ).size,
  }));

  return (
    <>
      <BackButton href="/" label="Back to the map" />
      <MapSheet label="Routes" size="tall">
        <div className="flex items-center justify-between gap-3 pt-4">
          <h1 className="sheet-title">Routes</h1>
          <Link
            href="/"
            aria-label="Close routes"
            className="-mr-3 flex size-tap items-center justify-center"
          >
            <Icon name="close" />
          </Link>
        </div>
        <RouteList routes={items} />
      </MapSheet>
    </>
  );
}
