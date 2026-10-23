import { ButtonLink } from "./Button";
import { Icon } from "./Icon";

/**
 * The bar at the bottom of the trip search screen. Both links go to
 * placeholder pages for now: the map comes in W5, feedback capture later.
 */
export function SearchFooter() {
  return (
    <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-surface px-5 pt-3 pb-4">
      <ButtonLink
        href="/pick-on-map"
        variant="outline"
        size="compact"
        icon={<Icon name="location-outline" size={18} tone="civic" />}
      >
        Pick on map
      </ButtonLink>
      <ButtonLink href="/landmark-missing" variant="text" className="ml-auto">
        Landmark missing?
      </ButtonLink>
    </footer>
  );
}
