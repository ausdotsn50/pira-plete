// Where the two name labels of a trip sit beside its end points. Works in
// screen pixels, so it needs no map: the map hands over where things are.

export type Point = { x: number; y: number };
export type Box = { left: number; top: number; right: number; bottom: number };
export type LabelSide = "right" | "left" | "top" | "bottom";
export type LabelSize = { width: number; height: number };

/** From a point's centre to its label: the big ring's 16px radius and a 3px gap. */
export const LABEL_GAP = 19;
/** How far along the line to look for the way it leaves an end point. */
const LEAVING_PX = 40;
/** How finely to check whether a label would cover the line. */
const LINE_STEP_PX = 8;

/**
 * A label's box on this side of its point. Above or below, it slides along to
 * stay inside `area`, still over its point.
 */
function labelBox(at: Point, size: LabelSize, side: LabelSide, area: Box): Box {
  const { width, height } = size;
  const centred = Math.min(
    Math.max(at.x - width / 2, area.left),
    area.right - width,
  );
  const left =
    side === "right"
      ? at.x + LABEL_GAP
      : side === "left"
        ? at.x - LABEL_GAP - width
        : centred;
  const top =
    side === "top"
      ? at.y - LABEL_GAP - height
      : side === "bottom"
        ? at.y + LABEL_GAP
        : at.y - height / 2;
  return { left, top, right: left + width, bottom: top + height };
}

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const holds = (outer: Box, inner: Box) =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;

const inBox = (box: Box, { x, y }: Point) =>
  x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

/** Whether the line passes through the box, checked every few pixels. */
function coversLine(box: Box, line: readonly Point[]) {
  return line.some((point, index) => {
    const next = line[index + 1];
    if (!next) return inBox(box, point);
    const steps = Math.ceil(
      Math.hypot(next.x - point.x, next.y - point.y) / LINE_STEP_PX,
    );
    for (let step = 0; step < steps; step++) {
      const part = step / steps;
      const x = point.x + (next.x - point.x) * part;
      const y = point.y + (next.y - point.y) * part;
      if (inBox(box, { x, y })) return true;
    }
    return false;
  });
}

/** The sides to try: away from where the line leaves, then round the point. */
function sidesToTry(at: Point, line: readonly Point[]): LabelSide[] {
  const leaving =
    line.find(
      (point) => Math.hypot(point.x - at.x, point.y - at.y) >= LEAVING_PX,
    ) ??
    line.at(-1) ??
    at;
  return at.x >= leaving.x
    ? ["right", "left", "top", "bottom"]
    : ["left", "right", "top", "bottom"];
}

/**
 * Where each end's label goes, the first end first: on a side where it stays
 * inside `area` and clear of `avoid`, the other end's point and the label
 * already placed, and off the line if it can be. With no such side, the first
 * choice: a label cut off by the screen's edge beats no label. `offset` is how
 * far the label's centre sits from its point, as [x, y].
 */
export function placeEndLabels({
  ends,
  line,
  area,
  avoid,
}: {
  ends: readonly { at: Point; size: LabelSize }[];
  /** The trip's line, from the first end to the last. */
  line: readonly Point[];
  /** Where a label may sit. */
  area: Box;
  /** What a label must not cover, like the Back button. */
  avoid: readonly Box[];
}): { side: LabelSide; offset: [number, number] }[] {
  const taken = [
    ...avoid,
    ...ends.map(({ at }) => ({
      left: at.x - LABEL_GAP,
      top: at.y - LABEL_GAP,
      right: at.x + LABEL_GAP,
      bottom: at.y + LABEL_GAP,
    })),
  ];
  return ends.map(({ at, size }, index) => {
    // The line as it leaves this end, so the last end looks backwards along it.
    const leaving = index === 0 ? line : [...line].reverse();
    const sides = sidesToTry(at, leaving);
    const boxOn = (side: LabelSide) => labelBox(at, size, side, area);
    const free = sides.filter((side) => {
      const box = boxOn(side);
      return holds(area, box) && !taken.some((other) => overlaps(other, box));
    });
    const side =
      free.find((each) => !coversLine(boxOn(each), line)) ??
      free[0] ??
      sides[0] ??
      "right";
    const box = boxOn(side);
    taken.push(box);
    return {
      side,
      offset: [
        box.left + size.width / 2 - at.x,
        box.top + size.height / 2 - at.y,
      ],
    };
  });
}
