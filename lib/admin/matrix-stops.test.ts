import { describe, expect, it } from "vitest";

import { routeRepository } from "../data";
import {
  matrixText,
  parseMatrixRows,
  placeIdForName,
  stopsFromMatrix,
  typedFromOwnMatrix,
} from "./matrix-stops";

const route7 = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((route) => route.lptrp_no === 7)!;
const places = routeRepository.places();
const stops7 = routeRepository.routeStops(route7);
const route9 = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((route) => route.lptrp_no === 9)!;

describe("matrix stops (UC18)", () => {
  it("rebuilds route 7's stops exactly from its matrix rows", () => {
    const text = matrixText(stops7, places, route7.circuit_km);
    const built = stopsFromMatrix({
      lptrpNo: 7,
      plate: "084402",
      places,
      ...text,
    });
    expect(built.problems).toEqual([]);
    expect(built.unknown).toEqual([]);
    expect(built.circuitKm).toBe(14);
    expect(built.stops).toEqual(stops7);
  });

  it("flags a km that doesn't go up (TS18: NIA 0, Robinsons 2, AEP Signshop 1)", () => {
    const { problems } = parseMatrixRows(
      "0, NIA\n2, Robinsons\n1, AEP Signshop",
      "inbound",
    );
    expect(problems).toEqual([
      {
        direction: "inbound",
        line: 3,
        message: "Check the km: 1 isn’t more than the line above (2).",
      },
    ]);
    expect(
      parseMatrixRows("0, NIA\n2, Robinsons\n3, AEP Signshop", "inbound")
        .problems,
    ).toEqual([]);
  });

  it("lists matrix names that aren't places yet", () => {
    const built = stopsFromMatrix({
      lptrpNo: 7,
      plate: "084402",
      places,
      inbound: "0, NIA\n1, New Market\n2, Savemore",
      outbound: "0, Savemore\n2, NIA",
    });
    expect(built.unknown).toEqual(["New Market"]);
  });

  it("finds a place by its name ignoring case and accents", () => {
    const built = stopsFromMatrix({
      lptrpNo: 7,
      plate: "084402",
      places,
      inbound: "0, nia\n1, STO NINO CHURCH",
      outbound: "0, Sto Niño Church\n1, NIA",
    });
    expect(built.unknown).toEqual([]);
    expect(built.stops.map((stop) => stop.place_id)).toEqual([
      "nia",
      "sto-nino-church",
    ]);
  });

  it("tells route 9's stops, from route 7's matrix, from typed ones", () => {
    expect(typedFromOwnMatrix(stops7)).toBe(true);
    expect(typedFromOwnMatrix(routeRepository.routeStops(route9))).toBe(false);
    expect(typedFromOwnMatrix([])).toBe(true);
  });

  it("makes a new place's id from its name", () => {
    expect(placeIdForName("New Market")).toBe("new-market");
    expect(placeIdForName("Sto. Niño Church")).toBe("sto-nino-church");
  });
});
