import { Icon } from "./Icon";

/**
 * Shown instead of a fare when the route only runs the other way between
 * the two stops (H04, decision 0008). Never with a fare: the full-circuit
 * fare for a short backward trip would mislead. The map behind the sheet
 * shows the walk between the two places (board 9).
 */
export function WrongWayNote({ walkMinutes }: { walkMinutes: number }) {
  return (
    <section
      role="note"
      className="flex items-start gap-3 rounded-card border border-line-card bg-surface px-4 pt-4.5 pb-4"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-action-tint">
        <Icon name="walk-outline" size={22} tone="action" />
      </span>
      <div className="flex flex-col gap-1 pt-0.5">
        <p className="card-title">This route only goes the other way here.</p>
        <p className="body text-muted">
          About a {walkMinutes}-minute walk. Riding would take you round the
          whole loop.
        </p>
      </div>
    </section>
  );
}
