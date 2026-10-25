// What the routes map checks before it loads, kept apart from MapLibre so it
// can be tested: whether to wait for "Show map", and the colours to draw with.
import { MAP_TOKENS, type MapColours } from "@/lib/map-style";

/** The Network Information API, where the browser has it (Chrome on Android). */
export type Connection = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
};

/**
 * Wait for "Show map" with data saving on or on a 2G connection: the map's
 * code and tiles cost data the list below doesn't need.
 */
export function waitForMap(connection: Connection | undefined): boolean {
  return (
    connection?.saveData === true ||
    connection?.effectiveType === "slow-2g" ||
    connection?.effectiveType === "2g"
  );
}

/**
 * The route a page is about, from its address: 7 on /routes/7-marasbaras.
 * The home and the routes list choose none, so the map shows streets only.
 */
export function chosenRoute(pathname: string): number | undefined {
  const match = /^\/routes\/(\d+)(?:-|\/|$)/.exec(pathname);
  return match ? Number(match[1]) : undefined;
}

/**
 * The map's colours, read from the CSS variables in globals.css. Throws when
 * one is missing, rather than draw a map in the wrong colours.
 */
export function readMapColours(read: (variable: string) => string): MapColours {
  const colours: Partial<MapColours> = {};
  for (const [key, variable] of Object.entries(MAP_TOKENS)) {
    const value = read(variable).trim();
    if (!value)
      throw new Error(`The map needs ${variable}, set in globals.css`);
    colours[key as keyof MapColours] = value;
  }
  return colours as MapColours;
}
