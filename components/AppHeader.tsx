import type { ReactNode } from "react";

import { cx } from "./cx";
import { Logo } from "./Logo";

type AppHeaderProps = {
  /** Leaves 58px under the logo so the EndpointCard can sit 42px into the band. */
  overlap?: boolean;
  /** Anything after the logo, on the same row. */
  children?: ReactNode;
};

/** The civic blue band with the logo, at the top of the trip search screen. */
export function AppHeader({ overlap = true, children }: AppHeaderProps) {
  return (
    <header
      className={cx(
        "on-civic flex shrink-0 items-center gap-2.5 bg-civic px-5 pt-4.5 text-on-fill",
        overlap ? "pb-14.5" : "pb-4.5",
      )}
    >
      <Logo />
      {children}
    </header>
  );
}
