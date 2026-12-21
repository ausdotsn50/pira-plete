import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { parseDataset } from "./dataset";
import { createRouteRepository } from "./repository";
import {
  filterLandmarks,
  foldForSearch,
  isTripServed,
  landmarksByRoute,
  nearestLandmark,
  searchLandmarks,
  uniqueLandmarks,
  type RouteLandmarks,
} from "./search";
import { completeDataset } from "./test-fixtures";

const fixture = createRouteRepository(parseDataset(completeDataset()));
const fixtureRoutes = fixture.listRoutes({ includeIncomplete: true });

// Route 7 as the data files hold it. The data lists every LPTRP route, but
// only route 7 has a matrix, so these tests use it alone.
const routes = routeRepository
  .listRoutes({ includeIncomplete: true })
  .filter((route) => route.lptrp_no === 7);
const landmarks = searchLandmarks(routeRepository, routes);
const niaPin = landmarks.find((landmark) => landmark.id === "nia")?.pin;
if (!niaPin) throw new Error("NIA should be pinned in data/places.json");

// About 1 km of latitude is 0.009°, so 0.0027° is about 300 m.
const southOf = (pin: { lat: number; lng: number }, degrees: number) => ({
  lat: pin.lat - degrees,
  lng: pin.lng,
});

describe("searchLandmarks", () => {
  it("lists each place once, where it first appears along the loop", () => {
    // The fixture passes Robinsons at km 2 and again at km 12.
    expect(searchLandmarks(fixture, fixtureRoutes).map((l) => l.id)).toEqual([
      "nia",
      "robinsons",
      "savemore",
    ]);
  });

  it("lists route 7's 9 landmarks in route order, Marasbaras to downtown", () => {
    expect(landmarks.map((landmark) => landmark.name)).toEqual([
      "National Irrigation Administration Regional Office VIII",
      "Mikyu Mart",
      "Robinsons Place Tacloban",
      "AEP Signshop",
      "Kalipayan Road",
      "Redemptorist Church",
      "Santo Niño Parish",
      "SaveMore",
      "Corner Sto Niño St",
    ]);
  });

  it("carries a pin where the place has one", () => {
    expect(niaPin).toEqual({ lat: 11.190731, lng: 125.003436 });
    // The fixture's NIA has no pin.
    const unpinned = searchLandmarks(fixture, fixtureRoutes);
    expect(unpinned.find((l) => l.id === "nia")?.pin).toBeUndefined();
  });

  it("carries the route it's on, for the result's second line", () => {
    expect(
      landmarks.every((l) => l.routes?.join() === "Tacloban City – Marasbaras"),
    ).toBe(true);
  });

  it("goes by the map's name, and keeps the others for search", () => {
    expect(landmarks.find((l) => l.id === "robinsons-south")?.aliases).toEqual([
      "Robinsons",
      "Robinsons South",
      "Robinsons Tacloban",
    ]);
    expect(landmarks.find((l) => l.id === "savemore")?.aliases).toEqual([
      "Savemore",
      "SM Savemore Tacloban",
    ]);
  });
});

describe("landmarksByRoute", () => {
  it("gives route 7 under its name, with its 9 landmarks in route order", () => {
    const [route7, ...others] = landmarksByRoute(routeRepository, routes);
    expect(others).toEqual([]);
    expect(route7?.lptrpNo).toBe(7);
    expect(route7?.name).toBe("Tacloban City – Marasbaras");
    expect(route7?.landmarks).toEqual(landmarks);
  });

  it("gives nothing when no route is shown", () => {
    expect(landmarksByRoute(routeRepository, [])).toEqual([]);
  });
});

describe("uniqueLandmarks", () => {
  it("lists a place on two routes once, where the first route has it, with both routes", () => {
    const nia = { id: "nia", name: "NIA", routes: ["Marasbaras"] };
    const savemore7 = {
      id: "savemore",
      name: "Savemore",
      routes: ["Marasbaras"],
    };
    const savemore11 = {
      id: "savemore",
      name: "Savemore",
      routes: ["Tagpuro"],
    };
    const sagkahan = { id: "sagkahan", name: "Sagkahan", routes: ["Tagpuro"] };
    const twoRoutes: RouteLandmarks[] = [
      { lptrpNo: 7, name: "Marasbaras", landmarks: [nia, savemore7] },
      { lptrpNo: 11, name: "Tagpuro", landmarks: [sagkahan, savemore11] },
    ];
    expect(uniqueLandmarks(twoRoutes)).toEqual([
      nia,
      { ...savemore7, routes: ["Marasbaras", "Tagpuro"] },
      sagkahan,
    ]);
  });
});

describe("foldForSearch", () => {
  it("ignores case and accents", () => {
    expect(foldForSearch("Sto Niño Church")).toBe("sto nino church");
  });

  it("drops apostrophes and turns other punctuation into single spaces", () => {
    expect(foldForSearch("  Robinson’s  ")).toBe("robinsons");
    expect(foldForSearch("Sto. Niño St.")).toBe("sto nino st");
    expect(foldForSearch("Corner Sto Niño St / Rizal")).toBe(
      "corner sto nino st rizal",
    );
  });
});

describe("filterLandmarks", () => {
  const names = (query: string) =>
    filterLandmarks(landmarks, query).map((landmark) => landmark.name);

  it("keeps every landmark, in route order, when nothing is typed", () => {
    expect(filterLandmarks(landmarks, "")).toBe(landmarks);
    expect(filterLandmarks(landmarks, "   ")).toBe(landmarks);
  });

  it("finds a name from its first letters", () => {
    expect(names("rob")).toEqual(["Robinsons Place Tacloban"]);
  });

  it("finds a name typed without its accent, keeping route order", () => {
    expect(names("nino")).toEqual(["Santo Niño Parish", "Corner Sto Niño St"]);
    expect(names("Sto. Niño")).toEqual([
      "Santo Niño Parish",
      "Corner Sto Niño St",
    ]);
  });

  it("finds a name anywhere in it, not only at the start", () => {
    expect(names("church")).toEqual([
      "Redemptorist Church",
      "Santo Niño Parish",
    ]);
  });

  it("puts names that start with what's typed first, then route order", () => {
    expect(names("s")).toEqual([
      "Santo Niño Parish",
      "SaveMore",
      "National Irrigation Administration Regional Office VIII",
      "Robinsons Place Tacloban",
      "AEP Signshop",
      "Redemptorist Church",
      "Corner Sto Niño St",
    ]);
  });

  it("finds a landmark by another name commuters use", () => {
    expect(names("tacloban")).toEqual(["Robinsons Place Tacloban", "SaveMore"]);
  });

  it("finds nothing for a name no landmark has", () => {
    expect(names("jollibee")).toEqual([]);
  });
});

describe("nearestLandmark", () => {
  it("finds the landmark you're standing at", () => {
    expect(nearestLandmark(landmarks, niaPin)?.id).toBe("nia");
  });

  it("finds a place about 130 m away", () => {
    expect(nearestLandmark(landmarks, southOf(niaPin, 0.0012))?.id).toBe("nia");
  });

  it("finds nothing about 170 m away, past the 150 m limit", () => {
    expect(nearestLandmark(landmarks, southOf(niaPin, 0.0015))).toBeUndefined();
  });

  it("skips places that aren't pinned", () => {
    const unpinnedOnly = [{ id: "mikyu-mart", name: "Mikyu Mart" }];
    expect(nearestLandmark(unpinnedOnly, niaPin)).toBeUndefined();
  });
});

describe("isTripServed", () => {
  it("is true when a route has both places", () => {
    expect(
      isTripServed(routeRepository, routes, "robinsons-south", "savemore"),
    ).toBe(true);
  });

  it("is false for the same place twice", () => {
    expect(isTripServed(routeRepository, routes, "savemore", "savemore")).toBe(
      false,
    );
  });

  it("is false for a place no route has", () => {
    expect(isTripServed(routeRepository, routes, "nope", "savemore")).toBe(
      false,
    );
  });

  it("is false when no route is shown", () => {
    expect(
      isTripServed(routeRepository, [], "robinsons-south", "savemore"),
    ).toBe(false);
  });
});
