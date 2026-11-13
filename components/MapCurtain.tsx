import { cx } from "./cx";

type MapCurtainProps = {
  /** The map has drawn: the curtain fades away, so the map fades in. */
  lifting?: boolean;
};

/**
 * What covers the map until it has drawn its first full view: the map's own
 * ground, breathing softly, with "Loading the map" fading in and out in the
 * middle of the map's free area. Taps pass through it. With reduced motion,
 * nothing moves.
 */
export function MapCurtain({ lifting = false }: MapCurtainProps) {
  return (
    <div
      aria-hidden={lifting || undefined}
      className={cx(
        "pointer-events-none absolute inset-0 bg-concrete transition-opacity duration-300 motion-safe:animate-breathe",
        lifting && "opacity-0",
      )}
    >
      {/* In the middle of the map above the sheet: about a third of the way
          down, or near the top when a tall sheet covers most of the map. */}
      <p className="caption absolute inset-x-0 top-[32%] text-center text-muted motion-safe:animate-fade-pulse [body:has([data-map-sheet=tall])_&]:top-[10dvh]">
        Loading the map
      </p>
    </div>
  );
}
