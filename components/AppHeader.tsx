import type { ReactNode } from "react";

import { Logo } from "./Logo";

type AppHeaderProps = {
  /** Anything after the logo, on the same row. */
  children?: ReactNode;
};

/**
 * The action-coloured band with the logo, about 56px tall. Slim, so the search
 * fields and their results get the screen (decision 0005).
 */
export function AppHeader({ children }: AppHeaderProps) {
  return (
    <header className="on-action flex shrink-0 items-center gap-2.5 bg-action px-5 py-3 text-on-fill">
      <Logo />
      {children}
    </header>
  );
}
