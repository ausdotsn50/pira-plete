import { IONICONS, type IconName } from "./icons.generated";

export type { IconName };

export type IconTone =
  | "asphalt"
  | "kerb"
  | "civic"
  | "civic-dark"
  | "on-fill"
  | "sail"
  | "error"
  | "field"
  | "wheel";

// Whole class names, so Tailwind finds them when it scans this file.
const TONE_CLASS: Record<IconTone, string> = {
  asphalt: "text-asphalt",
  kerb: "text-kerb",
  civic: "text-civic",
  "civic-dark": "text-civic-dark",
  "on-fill": "text-on-fill",
  sail: "text-sail",
  error: "text-error",
  field: "text-field",
  wheel: "text-wheel",
};

// Each Ionicons file is one <svg> element: keep its viewBox and what's inside.
const SVG_FILE = /^<svg\b[^>]*\bviewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>$/;

type IconProps = {
  name: IconName;
  /** In px. The design system uses 14, 16, 18, 20, 22, 26 and 32. */
  size?: number;
  tone?: IconTone;
  className?: string;
};

/**
 * An Ionicons 8.1.0 icon, inlined as SVG when the page is rendered on the
 * server, so it adds no client JavaScript. It draws in currentColor, which
 * `tone` sets from the tokens. Decorative: the element it sits in carries the
 * label.
 */
export function Icon({
  name,
  size = 20,
  tone = "asphalt",
  className,
}: IconProps) {
  const [, viewBox, markup] = SVG_FILE.exec(IONICONS[name]) ?? [];
  if (!viewBox || markup === undefined) {
    throw new Error(`"${name}" is not one of the app's Ionicons`);
  }

  return (
    <svg
      viewBox={viewBox}
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={[TONE_CLASS[tone], className].filter(Boolean).join(" ")}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
