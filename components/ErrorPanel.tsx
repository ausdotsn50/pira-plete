import type { ReactNode } from "react";

type ErrorPanelProps = {
  title?: string;
  body?: string;
  /** The warning-outline icon in sail, at 22px, rendered by the caller. */
  icon?: ReactNode;
  /** Usually a primary "Try again" Button; leave it out for no button. */
  action?: ReactNode;
};

/**
 * What the search screen shows in place of the landmark list when route data
 * fails to load.
 */
export function ErrorPanel({
  title = "Couldn’t load route data",
  body = "Check your connection, then try again.",
  icon,
  action,
}: ErrorPanelProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-card bg-ground px-4 py-4.5"
    >
      <p className="section-title flex items-center gap-2.5">
        {icon}
        {title}
      </p>
      <p className="secondary text-muted">{body}</p>
      {action}
    </div>
  );
}
