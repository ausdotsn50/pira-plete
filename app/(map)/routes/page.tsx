import type { Metadata } from "next";
import Link from "next/link";

import { BackButton } from "@/components/BackButton";
import { Icon } from "@/components/Icon";
import { liveryText } from "@/components/LiveryLine";
import { MapSheet } from "@/components/MapSheet";
import { RouteCards } from "@/components/RouteCards";
import { routeRepository } from "@/lib/data";
import { routeHref } from "@/lib/route-map";

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

export const metadata: Metadata = { title: "Routes – Pira Plete" };

/**
 * Browse routes: every shown route, in a tall sheet over the map, opened from
 * the home's Routes shortcut. The list is in the page's HTML, so it works
 * before and without the map.
 */
export default function RoutesPage() {
  const title = "Routes";
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
  const cards = routes.map((route) => {
    const stops = new Set(
      routeRepository.routeStops(route).map((stop) => stop.place_id),
    ).size;
    const photo = routeRepository.routePhoto(route);
    return {
      href: routeHref(route),
      photo: photo && {
        src: photo.src,
        width: photo.width,
        height: photo.height,
      },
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
