import type { RoutePhoto } from "@/lib/schema";

import { Icon } from "./Icon";

type RoutePhotoCardProps = {
  photo: RoutePhoto | undefined;
  /** The short name ("Marasbaras"), large on the photo. */
  title: string;
  /** The line under it, the full LPTRP name ("Tacloban City – Marasbaras"). */
  caption: string;
  /** For the photo's description: "The side of a vehicle on the …". */
  routeName: string;
  /** The heading level the title takes on its page. */
  as?: "h1" | "h2";
  /**
   * The size the route page and the trip details use: the card's own 20px
   * bold name, over the full name a step up at 14px, so it reads at a glance
   * over the photo. Otherwise 20px over 13px.
   */
  large?: boolean;
};

/**
 * A route's photo card (decision 0010): the vehicle's photo, or without
 * one, dark with a faint bus, and the name over a shade at the bottom.
 */
export function RoutePhotoCard({
  photo,
  title,
  caption,
  routeName,
  as: Heading = "h1",
  large = false,
}: RoutePhotoCardProps) {
  return (
    <div className="relative isolate flex min-h-44 flex-col justify-end overflow-hidden rounded-card bg-ink text-on-fill">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo.src}
          width={photo.width}
          height={photo.height}
          alt={`The ${photo.view} of a vehicle on the ${routeName} route, with its signboard`}
          // It's where the sheet is dragged from: a mouse drag mustn't pull
          // the photo out as a file instead.
          draggable={false}
          className="absolute inset-0 -z-10 size-full object-cover"
        />
      ) : (
        <Icon
          name="bus-outline"
          size={28}
          tone="muted"
          className="absolute top-4 right-4"
        />
      )}
      <div className="flex flex-col gap-0.5 px-4 pt-7 pb-3 [background:linear-gradient(to_bottom,transparent,var(--photo-shade)_28px)]">
        <Heading className="page-title">{title}</Heading>
        <p className={large ? "small" : "caption"}>{caption}</p>
      </div>
    </div>
  );
}
