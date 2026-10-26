import Link from "next/link";

import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { MapSheet } from "@/components/MapSheet";

/**
 * The home: the map of Tacloban's routes, the way into browsing them, and a
 * search bar that opens the trip search (H01's search, on its own page).
 */
export default function HomePage() {
  return (
    <>
      <div className="absolute top-4 left-4 z-10">
        <Logo variant="pill" />
      </div>
      <MapSheet label="Trip search">
        <Link
          href="/routes"
          className="action absolute -top-14 left-4 flex h-tap items-center gap-2 rounded-pill border border-line bg-surface pr-4.5 pl-3.5 text-action"
        >
          <Icon name="bus-outline" tone="action" />
          Browse routes
        </Link>
        <h1 className="sheet-title mt-5 mb-3">Where are you going?</h1>
        <Link
          href="/search"
          className="flex h-control-lg items-center gap-3 rounded-field border-(length:--border-mid) border-line bg-ground px-3.5 text-[16px] text-muted"
        >
          <Icon name="search-outline" tone="muted" />
          Search a landmark, like Robinsons
        </Link>
      </MapSheet>
    </>
  );
}
