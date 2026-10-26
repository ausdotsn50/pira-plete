import Link from "next/link";

import { cx } from "./cx";
import { Icon } from "./Icon";

type VehicleShortcutProps = {
  href: string;
  /** What the routes ride: "Jeepneys", "Multicabs". */
  label: string;
  /** The ring's colour, decoration only: the label says which vehicle it is. */
  ring: "accent" | "accent-2";
};

/**
 * A round shortcut to one kind of vehicle's routes, on the home map (board
 * 24): a dark circle with a ring, and its name under it. The circle will
 * hold the vehicle's photo once the photos are in; until then, a bus icon.
 */
export function VehicleShortcut({ href, label, ring }: VehicleShortcutProps) {
  return (
    <Link href={href} className="flex flex-col items-center gap-1">
      <span
        aria-hidden="true"
        className={cx(
          "flex size-15 items-center justify-center rounded-pill border-4 bg-ink",
          ring === "accent" ? "border-accent" : "border-accent-2",
        )}
      >
        <Icon name="bus-outline" size={26} tone="on-fill" />
      </span>
      <span className="rounded-pill bg-surface px-2 text-[13px] leading-[1.4] font-bold text-ink">
        {label}
      </span>
    </Link>
  );
}
