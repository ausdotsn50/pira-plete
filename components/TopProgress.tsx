/**
 * The thin bar across the top of the screen while a trip opens: the search
 * shows it from the tap, and the trip's loading screen carries it on until
 * the fare arrives. Teal, the action colour. With reduced motion it holds
 * still across the whole width.
 */
export function TopProgress({
  label = "Loading the trip",
}: {
  label?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      className="fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden"
    >
      <div className="h-full w-2/5 bg-action motion-safe:animate-progress motion-reduce:w-full motion-reduce:opacity-60" />
    </div>
  );
}
