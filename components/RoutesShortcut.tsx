import Link from "next/link";

import { Icon } from "./Icon";

/**
 * The home's way into the routes (board 24, decision 0013): a dark circle
 * with a coral ring above the word "Routes", bottom left of the map. Tacloban
 * has 20 routes, so one list serves; each card names its vehicle. The circle
 * will hold a vehicle photo once the photos are in; until then, a bus icon.
 */
export function RoutesShortcut() {
  return (
    <Link
      href="/routes"
      aria-label="All routes"
      className="flex flex-col items-center gap-1"
    >
      <span
        aria-hidden="true"
        className="flex size-15 items-center justify-center rounded-pill border-4 border-accent bg-ink"
      >
        <Icon name="bus-outline" size={26} tone="on-fill" />
      </span>
      <span
        aria-hidden="true"
        className="rounded-pill bg-surface px-2 text-[13px] leading-[1.4] font-bold text-ink"
      >
        Routes
      </span>
    </Link>
  );
}
