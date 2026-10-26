import { cx } from "./cx";

type LogoProps = {
  /**
   * "action" on an action fill (white wordmark), "pill" floating over the
   * map: a white pill with a border and a smaller ink wordmark.
   */
  variant?: "action" | "pill";
};

/**
 * The Pira Plete logo. Until a real logo exists the mark is a placeholder: a
 * bold "P" in the coral circle, set in text: ink on accent reads 4.1:1, so the
 * "P" stays large text (19px bold).
 * The circle is CSS, not a drawn shape.
 */
export function Logo({ variant = "action" }: LogoProps) {
  const pill = variant === "pill";
  return (
    <span
      className={cx(
        "inline-flex items-center",
        pill
          ? "gap-2 rounded-pill border border-line bg-surface py-1.25 pr-3.5 pl-1.25 text-ink"
          : "gap-2.5 text-on-fill",
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-logo-mark shrink-0 place-items-center rounded-full bg-accent text-[19px] leading-none font-extrabold text-ink"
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
