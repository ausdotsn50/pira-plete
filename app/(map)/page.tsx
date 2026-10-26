import Link from "next/link";

import { Greeting } from "@/components/Greeting";
import { Icon } from "@/components/Icon";
import { MapControls } from "@/components/MapControls";
import { MapSheet } from "@/components/MapSheet";
import { VehicleShortcut } from "@/components/VehicleShortcut";

/**
 * The home (board 24, decision 0013): the map of Tacloban with no logo on
 * it; the map's buttons on the right and the jeepney and multicab routes on
 * the left, just above the sheet; and the sheet with a greeting and the
 * search bar that opens the trip search. Landmarks are the search's job.
 */
export default function HomePage() {
  return (
    <MapSheet label="Trip search">
      <div className="absolute right-4 bottom-full mb-4">
        <MapControls
          zoomInIcon={<Icon name="add" size={22} tone="on-fill" />}
          zoomOutIcon={<Icon name="remove" size={22} tone="on-fill" />}
          compassIcon={<Icon name="navigate" size={22} tone="accent" />}
        />
      </div>
      <nav
        aria-label="Routes by vehicle"
        className="absolute bottom-full left-4 mb-4 flex gap-3"
      >
        <VehicleShortcut
          href="/routes/jeepneys"
          label="Jeepneys"
          ring="accent"
        />
        <VehicleShortcut
          href="/routes/multicabs"
          label="Multicabs"
          ring="accent-2"
        />
      </nav>
      <div className="mt-5 mb-3">
        <Greeting />
      </div>
      <Link
        href="/search"
        className="flex h-control-lg items-center gap-3 rounded-field border-(length:--border-mid) border-line bg-ground px-3.5 text-[16px] text-muted"
      >
        <Icon name="search-outline" tone="muted" />
        Search a landmark, like Robinsons
      </Link>
    </MapSheet>
  );
}
