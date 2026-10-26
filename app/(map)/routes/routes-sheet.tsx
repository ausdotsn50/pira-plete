import Link from "next/link";

import { BackButton } from "@/components/BackButton";
import { Icon } from "@/components/Icon";
import { liveryText } from "@/components/LiveryLine";
import { MapSheet } from "@/components/MapSheet";
import { RouteCards } from "@/components/RouteCards";
import { routeRepository } from "@/lib/data";
import { routeHref } from "@/lib/route-map";
import { vehicleKind, type VehicleKind } from "@/lib/route-words";

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * A list of routes in a tall sheet over the map: every shown route, or only
 * those ridden by one kind of vehicle (the home's shortcuts). The list is in
 * the page's HTML, so it works before and without the map.
 */
export function RoutesSheet({
  title,
  vehicle,
}: {
  title: string;
  vehicle?: VehicleKind;
}) {
  const routes = routeRepository
    .listRoutes({ includeIncomplete: showIncomplete })
    .filter((route) => !vehicle || vehicleKind(route) === vehicle);
  const cards = routes.map((route) => {
    const stops = new Set(
      routeRepository.routeStops(route).map((stop) => stop.place_id),
    ).size;
    return {
      href: routeHref(route),
      name: route.name,
      details: `${liveryText(route.vehicle_class, route.livery_colour)}, loop, ${stops} stops`,
    };
  });

  return (
    <>
      <BackButton href="/" label="Back to the map" />
      <MapSheet label={title} size="tall">
        <div className="flex items-center justify-between gap-3 pt-4">
          <h1 className="sheet-title">{title}</h1>
          <Link
            href="/"
            aria-label={`Close ${title.toLowerCase()}`}
            className="-mr-3 flex size-tap items-center justify-center"
          >
            <Icon name="close" />
          </Link>
        </div>
        <RouteCards routes={cards} />
      </MapSheet>
    </>
  );
}
