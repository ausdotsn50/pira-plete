import type { ReactNode } from "react";

import { Icon } from "./Icon";

/**
 * A neutral note in civic tint, for explaining a fallback, such as the route
 * sketch standing in for the map (H10). Not for warnings or errors.
 */
export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="note"
      className="flex items-start gap-2.5 rounded-control bg-civic-tint px-3.5 py-3 text-[14px] leading-[1.4] font-semibold text-civic-dark"
    >
      <Icon
        name="information-circle-outline"
        size={18}
        tone="civic"
        className="mt-px shrink-0"
      />
      <span>{children}</span>
    </p>
  );
}
