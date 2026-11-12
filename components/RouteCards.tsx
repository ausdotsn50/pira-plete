import Link from "next/link";

import { routeTitle } from "@/lib/route-words";

import { Icon } from "./Icon";

export type RouteCardItem = {
  /** The route page, /routes/7-marasbaras. */
  href: string;
  /** The full LPTRP name, "Tacloban City – Marasbaras". */
  name: string;
  /** The vehicle, "Traditional PUJ". */
  details: string;
  /** The jeepney's photo, once there is one (decision 0010). */
  photo?: {
    src: string;
    width: number;
    height: number;
    /** Where the crop centres, so the vehicle stays in the thumbnail. */
    focus?: string;
  };
};

/**
 * The shown routes as a list of rows: a small photo of the vehicle, the
 * route's short name with what tells it apart, the vehicle, and a chevron.
 * No route number. Without a photo, the thumbnail holds a bus icon.
 *
 * Rows, not tall photo cards: the LPTRP has 20 routes, and 168px cards made a
 * list four or five screens long, with each name at the bottom of a mostly
 * empty block. A row is about 72px, so the names line up on one edge and the
 * whole list is about two screens. The big photo is the route page's job.
 *
 * The name is the short one the trip options use (routeTitle, decision
 * 0012): "Marasbaras", with a "via" part on its own line. Screen readers hear
 * the full LPTRP name, which still holds the words on the row.
 *
 * Type steps of about 1.25: the page's 20px heading, the rows' 16px bold
 * names, then 13px for the "via" line and the vehicle.
 */
export function RouteCards({ routes }: { routes: RouteCardItem[] }) {
  if (routes.length === 0) {
    return <p className="body text-muted">No routes to show yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-line-card">
      {routes.map((route) => {
        const { title, detail } = routeTitle(route.name);
        return (
          <li
            key={route.href}
            className="relative flex items-center gap-3 py-3"
          >
            <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-field border border-line-card bg-ground">
              {route.photo ? (
                // Decorative: the link is the route's name, so the photo adds
                // nothing to read out (alt=""). Its description is on the page.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={route.photo.src}
                  width={route.photo.width}
                  height={route.photo.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                  style={{ objectPosition: route.photo.focus ?? "50% 35%" }}
                />
              ) : (
                <Icon name="bus-outline" size={22} tone="muted" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="body font-bold">
                {/* The whole row is the link: its ::after covers the row,
                    and its name is just the route's name. */}
                <Link
                  href={route.href}
                  aria-label={route.name}
                  className="after:absolute after:inset-0 after:rounded-field focus-visible:shadow-none focus-visible:after:shadow-focus"
                >
                  {title}
                </Link>
              </h2>
              {detail && <p className="caption text-muted">{detail}</p>}
              <p className="caption text-muted">{route.details}</p>
            </div>
            <Icon name="chevron-forward" tone="muted" className="shrink-0" />
          </li>
        );
      })}
    </ul>
  );
}
