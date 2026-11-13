import type { ReactNode, Ref } from "react";

import { cx } from "../cx";
import { IconSvg } from "../Icon";
// Just these four, so the others stay out of the browser bundle.
import {
  alertCircleOutline,
  checkmarkCircle,
  informationCircleOutline,
  warningOutline,
} from "../icons.generated";

export type BannerKind = "info" | "done" | "caution" | "error";

const LOOK = {
  info: {
    svg: informationCircleOutline,
    tone: "action",
    box: "border-l-4 border-action bg-action-tint text-action-dark",
  },
  done: {
    svg: checkmarkCircle,
    tone: "field",
    box: "border-l-4 border-field bg-field-tint text-ink",
  },
  caution: {
    svg: warningOutline,
    tone: "sail",
    box: "border-l-4 border-sail bg-sail-tint text-sail-ink",
  },
  error: {
    svg: alertCircleOutline,
    tone: "error",
    box: "border-(length:--border-mid) border-error bg-surface text-ink",
  },
} as const;

type BannerProps = {
  kind: BannerKind;
  title: string;
  /** A second line: what to do next, or why. */
  children?: ReactNode;
  /** For an error, so the form can move focus to it. */
  ref?: Ref<HTMLDivElement>;
  /**
   * A line under what it's about, with no box: the icon in the kind's
   * colour, the words in grey, or in red semibold for an error. For a page whose form
   * should stay the main thing (sign-in).
   */
  quiet?: boolean;
};

/**
 * A page's one message, next to what it's about: an icon and a colour for
 * its kind, always with words. Teal for information, green
 * for something done, sail orange for something to check, red for an error. An error is read out at once and
 * can take focus; the others are read out politely.
 */
export function Banner({ kind, title, children, ref, quiet }: BannerProps) {
  const look = LOOK[kind];
  if (quiet) {
    return (
      <div
        ref={ref}
        role={kind === "error" ? "alert" : "status"}
        tabIndex={kind === "error" ? -1 : undefined}
        className="flex items-start gap-2 outline-none"
      >
        <IconSvg
          svg={look.svg}
          size={18}
          tone={look.tone}
          className="mt-px shrink-0"
        />
        <div className="flex flex-col">
          <p
            className={cx(
              "small",
              kind === "error" ? "font-semibold text-error" : "text-muted",
            )}
          >
            {title}
          </p>
          {children && <p className="caption text-muted">{children}</p>}
        </div>
      </div>
    );
  }
  return (
    <div
      ref={ref}
      role={kind === "error" ? "alert" : "status"}
      tabIndex={kind === "error" ? -1 : undefined}
      className={cx(
        "flex items-start gap-2.5 rounded-control px-3.5 py-3 outline-none",
        look.box,
      )}
    >
      <IconSvg
        svg={look.svg}
        size={20}
        tone={look.tone}
        className="mt-px shrink-0"
      />
      <div className="flex flex-col gap-0.5">
        <p className="secondary font-bold">{title}</p>
        {children && <p className="small">{children}</p>}
      </div>
    </div>
  );
}
