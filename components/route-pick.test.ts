import { describe, expect, it } from "vitest";

import { addressFor, pickedRoute } from "./route-pick";

// Robinsons to SaveMore: routes 7 and 9 traditional, then route 7 aircon
// modern, cheapest first.
const served = [
  { key: "7-traditional", route: { lptrp_no: 7 } },
  { key: "9-traditional", route: { lptrp_no: 9 } },
  { key: "7-aircon-modern", route: { lptrp_no: 7 } },
];

describe("pickedRoute", () => {
  it("shows the cheapest when the address picks none", () => {
    expect(pickedRoute("", served)).toBe("7-traditional");
  });

  it("shows the option the address picks", () => {
    expect(pickedRoute("?route=7-aircon-modern", served)).toBe(
      "7-aircon-modern",
    );
  });

  it("shows a route's cheapest option for an address from before vehicle types", () => {
    expect(pickedRoute("?route=9", served)).toBe("9-traditional");
  });

  it("ignores an option that doesn't serve this trip", () => {
    expect(pickedRoute("?route=12", served)).toBe("7-traditional");
    expect(pickedRoute("?route=9-aircon-modern", served)).toBe("7-traditional");
    expect(pickedRoute("?route=nine", served)).toBe("7-traditional");
  });
});

describe("addressFor", () => {
  const trip = "https://pira-plete.vercel.app/trip/robinsons-south/savemore";

  it("puts a picked option in the address", () => {
    expect(addressFor(trip, "7-aircon-modern", served)).toBe(
      "/trip/robinsons-south/savemore?route=7-aircon-modern",
    );
  });

  it("leaves the cheapest out, so the plain link stays the same", () => {
    expect(addressFor(`${trip}?route=9`, "7-traditional", served)).toBe(
      "/trip/robinsons-south/savemore",
    );
  });
});
