import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { parseDataset } from "./dataset";
import { createRouteRepository } from "./repository";
import { isTripServed, nearestLandmark, searchLandmarks } from "./search";
import { completeDataset } from "./test-fixtures";

const fixture = createRouteRepository(parseDataset(completeDataset()));
const fixtureRoutes = fixture.listRoutes({ includeIncomplete: true });

// Route 7 as the data files hold it.
const routes = routeRepository.listRoutes({ includeIncomplete: true });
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
      "NIA",
      "Mikyu Mart",
      "Robinsons",
      "AEP Signshop",
      "Kalipayan Road",
      "Redemptorist Church",
      "Sto Niño Church",
      "Savemore",
      "Corner Sto Niño St",
    ]);
  });

  it("carries a pin where the place has one", () => {
    expect(niaPin).toEqual({ lat: 11.190731, lng: 125.003436 });
    expect(landmarks.find((l) => l.id === "mikyu-mart")?.pin).toBeUndefined();
  });
});

describe("nearestLandmark", () => {
  it("finds the landmark you're standing at", () => {
    expect(nearestLandmark(landmarks, niaPin)?.id).toBe("nia");
  });

  it("finds a landmark about 300 m away", () => {
    expect(nearestLandmark(landmarks, southOf(niaPin, 0.0027))?.id).toBe("nia");
  });

  it("finds nothing when the nearest landmark is about 500 m away", () => {
    expect(nearestLandmark(landmarks, southOf(niaPin, 0.0045))).toBeUndefined();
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
