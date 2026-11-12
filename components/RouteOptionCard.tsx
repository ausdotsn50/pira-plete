import Link from "next/link";

import type { Fare } from "@/lib/fare";
import { routeTitle, vehicleText } from "@/lib/route-words";
import type { Route } from "@/lib/schema";

import { cx } from "./cx";
import { Icon } from "./Icon";
import { Money } from "./Money";

type RouteOptionCardProps = {
  route: Route;
  fare: Fare;
  /** Whole km from the fare matrix (decision 0006). */
  rideKm: number;
  /** The km is worked out from a place's point on the route (decision 0006). */
  about?: boolean;
  /** Set when walking is quicker than riding round the loop (decision 0008). */
  walkMinutes?: number;
  /** The route the map draws: an action border and "Shown on the map". */
  chosen?: boolean;
  /**
   * Set when several routes serve the trip: the card becomes a radio of the
   * group `name` (RoutePicker), chosen while it's checked.
   */
  pick?: { name: string; checked: boolean };
  /** The route's details for this trip, linked from the chosen card. */
  detailsHref?: string;
};

/**
 * One route that serves the trip (board 8, decision 0012): the destination
 * and what tells it apart, the vehicle and the ride, and both fares on the
 * right, the regular one large. The same card whether one route serves the
 * trip or several. The chosen card links to the route's details.
 */
export function RouteOptionCard({
  route,
  fare,
  rideKm,
  about = false,
  walkMinutes,
  chosen = false,
  pick,
  detailsHref,
}: RouteOptionCardProps) {
  const { title, detail } = routeTitle(route.name);
  const id = `route-${route.lptrp_no}`;
  return (
    <section
      // The full LPTRP name; the card shows the short one.
      aria-label={route.name}
      className={cx(
        "group relative flex flex-col rounded-card border bg-surface",
        // Border and outline make 2px without moving the content by 1px.
        chosen ? "border-action outline outline-action" : "border-line-card",
        // As a radio, the checked one looks chosen, and the focus ring goes
        // round the whole card.
        pick &&
          "has-checked:border-action has-checked:outline has-checked:outline-action has-focus-visible:shadow-focus",
      )}
    >
      {pick && (
        <input
          type="radio"
          id={id}
          name={pick.name}
          value={route.lptrp_no}
          defaultChecked={pick.checked}
          aria-describedby={`${id}-ride ${id}-fares`}
          className="sr-only"
        />
      )}
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="card-title text-balance">
            {pick ? (
              // The name labels the radio; its ::after covers the card, so a
              // tap anywhere on it picks the route.
              <label
                htmlFor={id}
                className="cursor-pointer after:absolute after:inset-0 after:rounded-card"
              >
                {title}
              </label>
            ) : (
              title
            )}
          </h2>
          {detail && <p className="small">{detail}</p>}
          <p id={`${id}-ride`} className="caption text-muted">
            {vehicleText(route)}, {about ? "about " : ""}
            {rideKm} km ride
          </p>
          {walkMinutes !== undefined && (
            <p className="caption text-muted">
              Walking is quicker: about {walkMinutes} minutes.
            </p>
          )}
        </div>
        <div
          id={`${id}-fares`}
          className="flex shrink-0 flex-col items-end gap-1"
        >
          <Money amount={fare.regular} className="fare-card" />
          <span className="caption text-muted">
            <Money amount={fare.discounted} /> discounted
          </span>
        </div>
      </div>
      {(chosen || pick) && (
        <div
          className={cx(
            "label min-h-tap items-center justify-between border-t border-divider pl-4",
            pick ? "hidden group-has-checked:flex" : "flex",
          )}
        >
          <span className="text-muted">Shown on the map</span>
          {detailsHref && (
            <Link
              href={detailsHref}
              // Over the radio label's ::after, so it's the link that's tapped.
              className="relative z-10 flex min-h-tap items-center gap-0.5 px-4 text-action"
            >
              Details<span className="sr-only">: {title}</span>
              <Icon name="chevron-forward" size={16} tone="action" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
