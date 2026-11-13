import type { ReactNode } from "react";

/**
 * The bottom strip of an admin form's card: its actions on sand, edge to
 * edge, as the route page's Setup card ends with Publish. The actions sit on
 * the right, the way out (Cancel, a link) before the main one, which is last.
 * It sits inside a card with 24px padding and reaches its edges.
 */
export function FormFooter({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-6 mt-2 -mb-6 flex flex-wrap items-center justify-end gap-x-5 gap-y-3 rounded-b-card border-t border-line-card bg-ground px-6 py-4">
      {children}
    </div>
  );
}
