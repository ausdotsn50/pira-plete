import Link from "next/link";

import { formatKm } from "@/lib/distance";
import type { Fare } from "@/lib/fare";
import { routeTitle, VEHICLE_WORDS } from "@/lib/route-words";
import type { Route, VehicleClass } from "@/lib/schema";
import type { Km } from "@/lib/types";

import { cx } from "./cx";
import { Icon } from "./Icon";
import { Money } from "./Money";
import { RouteThumbnail, type RoutePhoto } from "./RouteThumbnail";
import { Tag } from "./Tag";

type RouteOptionCardProps = {
  route: Route;
  /** The option's key (optionKey), unique among the trip's cards. */
  optionKey: string;
  /** The vehicle type of the fare, named under its section heading. */
  vehicleClass?: VehicleClass;
  fare: Fare;
  /** The route's vehicle, as the Routes list shows it. */
  photo?: RoutePhoto;
  /** The exact km the fare is charged on. */
  rideKm: Km;
  /** The km is worked out from a place's point on the route. */
  about?: boolean;
  /** Set when walking is quicker than riding round the loop. */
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
 * One route that serves the trip: the Routes list's row, a thumbnail and the
 * short name, with the trip's ride and both fares. The left column reads
 * down as the commuter's questions: which route, how far, and what they pay
 * with a discount; the regular fare stands on the right, where the eye
 * compares cards. A fare for a part km says it is calculated, since no
 * LTFRB table prints it, and a fare at a rate nobody has found on the LTFRB
 * website yet says it is provisional. The vehicle type is the heading of the
 * card's section, and in its name for screen readers; the fare guide is on
 * the option's details for the trip.
 *
 * The same card whether one route serves the trip or several. The chosen
 * card links to the route's details.
 */
export function RouteOptionCard({
  route,
  optionKey,
  vehicleClass,
  fare,
  photo,
  rideKm,
  about = false,
  walkMinutes,
  chosen = false,
  pick,
  detailsHref,
}: RouteOptionCardProps) {
  const { title, detail } = routeTitle(route.name);
  const id = `option-${optionKey}`;
  return (
    <section
      // The full LPTRP name and the vehicle type; the card shows the short
      // name, under its section's heading.
      aria-label={
        vehicleClass
          ? `${route.name}, ${VEHICLE_WORDS[vehicleClass]}`
          : route.name
      }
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
          value={optionKey}
          defaultChecked={pick.checked}
          aria-describedby={`${id}-ride ${id}-fare ${id}-discounted${fare.calculated ? ` ${id}-calculated` : ""}`}
          className="sr-only"
        />
      )}
      <div className="flex items-center gap-3 px-4 py-3">
        <RouteThumbnail photo={photo} />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* 16px bold, as the Routes list's names. Under the h2 of its
              vehicle type's section. */}
          <h3 className="body font-bold text-balance">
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
          </h3>
          {detail && <p className="caption text-muted">{detail}</p>}
          <p id={`${id}-ride`} className="caption text-muted">
            {about ? "About " : ""}
            {formatKm(rideKm)} km ride
          </p>
          <p
            id={`${id}-discounted`}
            className="caption font-bold text-action tabular-nums"
          >
            Discounted <Money amount={fare.discounted} />
          </p>
          {fare.calculated && (
            <p id={`${id}-calculated`} className="caption text-muted">
              Calculated fare
            </p>
          )}
          {walkMinutes !== undefined && (
            <p className="caption text-muted">
              Walking is quicker: about {walkMinutes} minutes.
            </p>
          )}
        </div>
        {/* The fare over its label on screen, and a provisional rate's tag
            under them; "Provisional Regular ₱19.50" for screen readers, as
            "Discounted ₱15.50" reads. */}
        <p
          id={`${id}-fare`}
          className="flex shrink-0 flex-col-reverse items-end"
        >
          {fare.period.provisional && (
            <>
              <Tag size="sm" className="mt-1">
                Provisional
              </Tag>{" "}
            </>
          )}
          <span className="caption text-muted">Regular</span>{" "}
          <Money
            amount={fare.regular}
            className="text-[20px] leading-[1.2] font-extrabold"
          />
        </p>
      </div>
      {(chosen || pick) && (
        <div
          className={cx(
            "label min-h-tap items-center justify-between border-t border-divider pl-4",
            pick ? "hidden group-has-checked:flex" : "flex",
          )}
        >
          {/* A status, a step quieter than the Details link beside it. */}
          <span className="caption font-semibold text-muted">
            Shown on the map
          </span>
          {detailsHref && (
            <Link
              href={detailsHref}
              // Over the radio label's ::after, so it's the link that's tapped.
              className="relative z-10 flex min-h-tap items-center gap-0.5 px-4 text-action"
            >
              Details
              <span className="sr-only">
                : {title}
                {vehicleClass && `, ${VEHICLE_WORDS[vehicleClass]}`}
              </span>
              <Icon name="chevron-forward" size={16} tone="action" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
