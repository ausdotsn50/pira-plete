import Link from "next/link";

import { Icon } from "./Icon";

type BackButtonProps = {
  href: string;
  /** The accessible name: where it goes ("Back to trip search"). */
  label: string;
};

/**
 * The float back button over a map (BackButton README): a 44px white circle
 * with a 1px line border, 16px from the top left of the map.
 */
export function BackButton({ href, label }: BackButtonProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="absolute top-4 left-4 z-10 flex size-tap items-center justify-center rounded-pill border border-line bg-surface"
    >
      <Icon name="chevron-back" size={20} />
    </Link>
  );
}
