import type { RouteStatus } from "@/lib/admin/store";

import { cx } from "../cx";

/**
 * A route's status as a tag (board 9A): Published in the success green,
 * Draft in grey. The word carries the meaning; the colour only helps a
 * column of 20 scan.
 */
export function StatusTag({ status }: { status: RouteStatus }) {
  const published = status === "published";
  return (
    <span
      className={cx(
        "inline-block rounded-pill px-2.5 py-0.5 text-[13px] leading-[1.4] font-bold whitespace-nowrap",
        published ? "bg-field-tint text-field" : "bg-divider text-muted",
      )}
    >
      {published ? "Published" : "Draft"}
    </span>
  );
}
