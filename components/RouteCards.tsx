import Link from "next/link";

import { Icon } from "./Icon";

export type RouteCardItem = {
  /** The route page, /routes/7-marasbaras. */
  href: string;
  name: string;
  /** "Traditional PUJ, loop, 9 stops". */
  details: string;
  /** The jeepney's photo, once there is one (decision 0010). */
  photo?: {
    src: string;
    width: number;
    height: number;
    /** Where the crop centres, so the signboard stays clear of the text. */
    focus?: string;
  };
};

/**
 * The shown routes as cards (decision 0010): the jeepney's photo as the
 * background, the name across the card on a shade that fades in behind the
 * text, and the details under it. No route number on the card. Without a
 * photo the card is asphalt with a faint bus, and the text reads the same.
 */
export function RouteCards({ routes }: { routes: RouteCardItem[] }) {
  if (routes.length === 0) {
    return <p className="body text-kerb">No routes to show yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-3 pt-2">
      {routes.map((route) => (
        <li
          key={route.href}
          className="relative isolate flex min-h-42 flex-col justify-end overflow-hidden rounded-card bg-asphalt text-on-fill"
        >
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
              className="absolute inset-0 -z-10 size-full object-cover"
              style={{ objectPosition: route.photo.focus ?? "50% 35%" }}
            />
          ) : (
            <Icon
              name="bus-outline"
              size={28}
              tone="kerb"
              className="absolute top-4 right-4"
            />
          )}
          <div className="flex items-end gap-3 px-4 pt-7 pb-3 [background:linear-gradient(to_bottom,transparent,var(--photo-shade)_28px)]">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h2 className="card-title">
                {/* The whole card is the link: its ::after covers the card,
                    and its name is just the route's name. */}
                <Link
                  href={route.href}
                  className="after:absolute after:inset-0 after:rounded-card focus-visible:shadow-none focus-visible:after:shadow-focus"
                >
                  {route.name}
                </Link>
              </h2>
              <p className="caption">{route.details}</p>
            </div>
            <Icon
              name="chevron-forward"
              tone="on-fill"
              className="mb-0.5 shrink-0"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
