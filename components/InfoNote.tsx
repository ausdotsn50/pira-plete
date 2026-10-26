import type { ReactNode } from "react";

import { Icon } from "./Icon";

/**
 * A neutral note in action tint, for explaining a fallback, such as the map
 * not loading. Not for warnings or errors.
 */
export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="note"
      className="flex items-start gap-2.5 rounded-control bg-action-tint px-3.5 py-3 text-[14px] leading-[1.4] font-semibold text-action-dark"
    >
      <Icon
        name="information-circle-outline"
        size={18}
        tone="action"
        className="mt-px shrink-0"
      />
      <span>{children}</span>
    </p>
  );
}
