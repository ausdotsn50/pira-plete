import { describe, expect, it } from "vitest";

import { placeEndLabels } from "./end-labels";

const size = { width: 90, height: 43 };
const area = { left: 8, top: 8, right: 382, bottom: 600 };

describe("placeEndLabels", () => {
  it("puts each label away from where the line leaves its point", () => {
    // Up and to the right, as a ride from Robinsons to Savemore looks.
    const line = [
      { x: 150, y: 500 },
      { x: 200, y: 300 },
      { x: 240, y: 100 },
    ];
    expect(
      placeEndLabels({
        ends: [
          { at: { x: 150, y: 500 }, size },
          { at: { x: 240, y: 100 }, size },
        ],
        line,
        area,
        avoid: [],
      }),
    ).toMatchObject([{ side: "left" }, { side: "right" }]);
  });

  it("moves a label that wouldn't fit on the screen", () => {
    const line = [
      { x: 60, y: 300 },
      { x: 120, y: 200 },
    ];
    const [first] = placeEndLabels({
      ends: [{ at: { x: 60, y: 300 }, size }],
      line,
      area,
      avoid: [],
    });
    expect(first?.side).toBe("right");
  });

  it("keeps a label off the Back button", () => {
    const line = [
      { x: 110, y: 40 },
      { x: 300, y: 400 },
    ];
    const [first] = placeEndLabels({
      ends: [{ at: { x: 110, y: 40 }, size }],
      line,
      area,
      avoid: [{ left: 0, top: 0, right: 68, bottom: 68 }],
    });
    expect(first?.side).toBe("right");
  });

  it("doesn't put the second label on the first", () => {
    // Two points close together on a level line, both wanting the same space.
    const line = [
      { x: 200, y: 300 },
      { x: 205, y: 340 },
    ];
    const [first, second] = placeEndLabels({
      ends: [
        { at: { x: 200, y: 300 }, size },
        { at: { x: 205, y: 340 }, size },
      ],
      line,
      area,
      avoid: [],
    });
    expect(first?.side).not.toBe(second?.side);
  });

  it("prefers a side off the line, even if it isn't the first choice", () => {
    // Leaves up and to the left, so right comes first, but loops back through it.
    const line = [
      { x: 200, y: 300 },
      { x: 170, y: 240 },
      { x: 300, y: 240 },
      { x: 300, y: 300 },
    ];
    const [first] = placeEndLabels({
      ends: [{ at: { x: 200, y: 300 }, size }],
      line,
      area,
      avoid: [],
    });
    expect(first?.side).toBe("left");
  });

  it("slides a label above its point along, to stay on the screen", () => {
    // A walk near the right edge, with no room beside the point on either side.
    const wide = { width: 128, height: 48 };
    const [first] = placeEndLabels({
      ends: [{ at: { x: 299, y: 168 }, size: wide }],
      line: [
        { x: 299, y: 168 },
        { x: 120, y: 200 },
      ],
      area: { left: 8, top: 8, right: 312, bottom: 400 },
      avoid: [{ left: 150, top: 175, right: 280, bottom: 243 }],
    });
    expect(first?.side).toBe("top");
    // Its centre is 299 - 65 = 234: its right edge stops at the 312 limit, so
    // the label still sits over the point.
    expect(first?.offset).toEqual([-51, -43]);
  });

  it("gives how far the label's centre sits from its point", () => {
    const [first] = placeEndLabels({
      ends: [{ at: { x: 150, y: 300 }, size }],
      line: [
        { x: 150, y: 300 },
        { x: 50, y: 300 },
      ],
      area,
      avoid: [],
    });
    expect(first).toEqual({ side: "right", offset: [64, 0] });
  });

  it("keeps a label somewhere when nothing fits", () => {
    const [first] = placeEndLabels({
      ends: [{ at: { x: 10, y: 10 }, size: { width: 500, height: 500 } }],
      line: [{ x: 10, y: 10 }],
      area,
      avoid: [],
    });
    expect(first?.side).toBeDefined();
  });
});
