/**
 * The Pira Plete logo, for the civic header only. Until a real logo exists
 * the mark is a placeholder: a bold "P" in the yellow circle, set in text
 * (asphalt on wheel reads 9.7:1). The circle is CSS, not a drawn shape.
 */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-on-fill">
      <span
        aria-hidden="true"
        className="grid size-logo-mark shrink-0 place-items-center rounded-full bg-wheel text-[18px] leading-none font-extrabold text-asphalt"
      >
        P
      </span>
      <span className="wordmark">Pira Plete</span>
    </span>
  );
}
