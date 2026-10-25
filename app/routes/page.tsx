import type { Metadata } from "next";

import { InfoNote } from "@/components/InfoNote";
import { MapLoader } from "@/components/MapLoader";
import { RouteList } from "@/components/RouteList";
import { RouteMap } from "@/components/RouteMap";
import { routeRepository } from "@/lib/data";
import { routeMapData } from "@/lib/route-map";

export const metadata: Metadata = { title: "Routes – Pira Plete" };

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * The routes map (UC05 part 1): every shown route on the street map, and the
 * same routes listed under it, so the page works before and without the map.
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
    <div className="mx-auto flex min-h-dvh w-full max-w-screen flex-col">
      <RouteMap back={{ href: "/", label: "Back to trip search" }}>
        <MapLoader
          data={routeMapData(routeRepository, routes)}
          failed={
            <InfoNote>
              The map didn’t load. The routes are listed below.
            </InfoNote>
          }
        />
      </RouteMap>
      <main className="relative z-10 -mt-5 flex flex-1 flex-col gap-2 rounded-t-sheet border-t border-line bg-surface px-5 pt-5 pb-6">
        <h1 className="sheet-title">Routes</h1>
        <RouteList routes={items} />
      </main>
    </div>
  );
}
