import { cx } from "./cx";

type LogoProps = {
  /**
   * "civic" on the blue header (white wordmark), "pill" floating over the
   * map: a white pill with a border and a smaller asphalt wordmark.
   */
  variant?: "civic" | "pill";
};

/**
 * The Pira Plete logo. Until a real logo exists the mark is a placeholder: a
 * bold "P" in the yellow circle, set in text (asphalt on wheel reads 9.7:1).
 * The circle is CSS, not a drawn shape.
 */
export function Logo({ variant = "civic" }: LogoProps) {
  const pill = variant === "pill";
  return (
    <span
      className={cx(
        "inline-flex items-center",
        pill
          ? "gap-2 rounded-pill border border-line bg-surface py-1.25 pr-3.5 pl-1.25 text-asphalt"
          : "gap-2.5 text-on-fill",
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-logo-mark shrink-0 place-items-center rounded-full bg-wheel text-[18px] leading-none font-extrabold text-asphalt"
      >
        P
      </span>
      <span
        className={
          pill
            ? "text-[18px] leading-[1.4] font-extrabold tracking-[-0.01em]"
            : "wordmark"
        }
      >
        Pira Plete
      </span>
    </span>
  );
}
