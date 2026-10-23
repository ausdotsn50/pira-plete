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

type Look = {
  /** In px. The design system uses 14, 16, 18, 20, 22, 26 and 32. */
  size?: number;
  tone?: IconTone;
  className?: string;
};

/**
 * One Ionicons icon from its SVG file, drawn in currentColor, which `tone`
 * sets from the tokens. Decorative: the element it sits in carries the label.
 *
 * Use Icon everywhere you can. IconSvg is for the rare client component that
 * can't receive a server-rendered icon (app/error.tsx): import the one icon it
 * needs by itself, for example `warningOutline` from "./icons.generated", so
 * the build leaves the other icons out of the browser bundle.
 */
export function IconSvg({
  svg,
  size = 20,
  tone = "asphalt",
  className,
}: Look & { svg: string }) {
  const [, viewBox, markup] = SVG_FILE.exec(svg) ?? [];
  if (!viewBox || markup === undefined) {
    throw new Error("Not an Ionicons SVG file");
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

/**
 * An Ionicons 8.1.0 icon by name, inlined as SVG when the page is rendered on
 * the server, so it adds no client JavaScript. Client components get icons
 * already rendered, as props, instead of importing this.
 */
export function Icon({ name, ...look }: Look & { name: IconName }) {
  const svg = IONICONS[name] as string | undefined;
  if (!svg) throw new Error(`"${name}" is not one of the app's Ionicons`);
  return <IconSvg svg={svg} {...look} />;
}
