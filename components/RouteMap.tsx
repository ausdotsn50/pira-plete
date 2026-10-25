import type { ReactNode } from "react";

import { BackButton } from "./BackButton";

type RouteMapProps = {
  back: { href: string; label: string };
  /** The map itself (MapLoader), drawn over the concrete ground. */
  children: ReactNode;
};

/**
 * The frame for a map (RouteMap README): 360px of concrete ground, the map
 * inside it, and the float back button over it.
 */
export function RouteMap({ back, children }: RouteMapProps) {
  return (
    <div className="relative h-[360px] shrink-0 overflow-hidden bg-concrete">
      {children}
      <BackButton href={back.href} label={back.label} />
    </div>
  );
}
