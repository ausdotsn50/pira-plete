import { Icon } from "./Icon";

export type RoutePhoto = {
  src: string;
  width: number;
  height: number;
  /** Where the crop centres, so the vehicle stays in the thumbnail. */
  focus?: string;
};

/**
 * A route's vehicle at 64 by 48, the same in the Routes list and the trip
 * options, so a commuter who knows the route from one knows it in the other.
 * Without a photo, a sand tile holds a bus icon.
 *
 * Decorative: the name beside it already says which route it is, so the
 * photo adds nothing to read out (alt="").
 */
export function RouteThumbnail({ photo }: { photo?: RoutePhoto }) {
  return (
    <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-field border border-line-card bg-ground">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo.src}
          width={photo.width}
          height={photo.height}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          style={{ objectPosition: photo.focus ?? "50% 35%" }}
        />
      ) : (
        <Icon name="bus-outline" size={22} tone="muted" />
      )}
    </span>
  );
}
