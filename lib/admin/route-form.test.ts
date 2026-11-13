import { describe, expect, it } from "vitest";

import { routeRepository } from "../data";
import { changedFields, parseRouteForm, routeFields } from "./route-form";

const routes = routeRepository.listRoutes({ includeIncomplete: true });
const route7 = routes.find((route) => route.lptrp_no === 7)!;
const route1 = routes.find((route) => route.lptrp_no === 1)!;

describe("editing a route's plan (UC16)", () => {
  it("gives back route 7 unchanged from its own fields", () => {
    expect(parseRouteForm(routeFields(route7), route7)).toEqual({
      ok: true,
      value: route7,
    });
  });

  it("keeps what the form doesn't show: number, address, class, matrix km", () => {
    const parsed = parseRouteForm(
      { ...routeFields(route7), name: "Tacloban City – Marasbaras Loop" },
      route7,
    );
    expect(parsed.ok && parsed.value).toMatchObject({
      lptrp_no: 7,
      slug: "marasbaras",
      vehicle_class: "traditional_puj",
      circuit_km: 14,
      name: "Tacloban City – Marasbaras Loop",
    });
  });

  it("keeps route 1's open street list, which its flag allows", () => {
    expect(parseRouteForm(routeFields(route1), route1).ok).toBe(true);
  });

  it("marks every empty field that's needed", () => {
    const parsed = parseRouteForm(
      { ...routeFields(route7), name: " ", authorized_units: "" },
      route7,
    );
    expect(parsed).toEqual({
      ok: false,
      errors: { name: "Fill this in.", authorized_units: "Fill this in." },
    });
  });

  it("says what's wrong with a number, per field", () => {
    const parsed = parseRouteForm(
      {
        ...routeFields(route7),
        authorized_units: "56.5",
        official_length_km: "0",
      },
      route7,
    );
    expect(parsed).toEqual({
      ok: false,
      errors: {
        authorized_units: "Use a whole number above 0.",
        official_length_km: "Use a length in km above 0.",
      },
    });
  });

  it("refuses streets that don't end where they start", () => {
    const parsed = parseRouteForm(
      {
        ...routeFields(route7),
        street_sequence: "Real Street\nJustice Romualdez Street",
      },
      route7,
    );
    expect(parsed).toEqual({
      ok: false,
      errors: {
        street_sequence:
          "List at least 2 streets, ending where it starts: each LPTRP route is a loop.",
      },
    });
  });

  it("names what an edit changed, for the change log (UC24)", () => {
    expect(
      changedFields(route7, {
        ...route7,
        name: "Tacloban City – Marasbaras Loop",
        authorized_units: 60,
      }),
    ).toEqual(["name", "units allowed"]);
    expect(changedFields(route7, route7)).toEqual([]);
  });
});
