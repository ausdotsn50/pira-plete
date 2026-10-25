import Link from "next/link";

import { cx } from "./cx";
import { Icon } from "./Icon";

type BackButtonProps = {
  href: string;
  /** The accessible name: where it goes ("Back to the map"). */
  label: string;
  /**
   * "float": a 44px white circle with a 1px line border, 16px from the top
   * left of a map. "plain": a bare 44px target on a white page, pulled left
   * so the chevron lines up with the gutter (BackButton README).
   */
  variant?: "float" | "plain";
};

export function BackButton({
  href,
  label,
  variant = "float",
}: BackButtonProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cx(
        "flex size-tap items-center justify-center",
        variant === "float"
          ? "absolute top-4 left-4 z-10 rounded-pill border border-line bg-surface"
          : "-ml-2.5",
      )}
    >
      <Icon name="chevron-back" size={20} />
    </Link>
  );
}
