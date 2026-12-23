import type { ReactNode } from "react";

import { cx } from "./cx";

type TagProps = {
  children: ReactNode;
  /** 12px on an 18px line, for a tag inside a row. */
  size?: "sm";
  className?: string;
};

/**
 * A small outlined pill in the caution colour, beside a number to be careful
 * with: "Provisional" beside a fare whose rate nobody has found on the LTFRB
 * website yet. The words carry the meaning, never the colour alone.
 */
export function Tag({ children, size, className }: TagProps) {
  return (
    <span
      className={cx(
        "inline-block shrink-0 rounded-pill border-[1.5px] border-current font-bold text-sail",
        size === "sm"
          ? "px-2 text-[12px] leading-[18px]"
          : "px-2.5 py-px text-[13px] leading-[1.4]",
        className,
      )}
    >
      {children}
    </span>
  );
}
