/** Joins class names, skipping the ones switched off (false, undefined, ""). */
export const cx = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");
