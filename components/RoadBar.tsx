/**
 * The trip as a short stretch of road, in plain CSS: an asphalt pill with a
 * dashed white centre, a white ring where you board and a yellow dot where
 * you get off. Decorative: the names under it carry the meaning.
 */
export function RoadBar() {
  return (
    <span aria-hidden="true" className="relative block h-5.5">
      <span className="absolute inset-x-1.5 top-[5px] h-3 rounded-pill bg-asphalt" />
      <span className="absolute inset-x-5 top-[10px] h-0.5 bg-[repeating-linear-gradient(90deg,var(--on-fill)_0_8px,transparent_8px_15px)]" />
      <span className="absolute top-0 left-0 size-5.5 rounded-full border-[5px] border-asphalt bg-surface" />
      <span className="absolute top-0 right-0 size-5.5 rounded-full border-[2.5px] border-asphalt bg-wheel" />
    </span>
  );
}
