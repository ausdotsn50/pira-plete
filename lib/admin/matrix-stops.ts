// Route stops from a fare-landmark matrix (UC18), as scripts/build-route-7.mts
// builds route 7's: each direction is typed as the matrix prints it, one row
// per line ("0, NIA"); inbound starts at km 0 of the loop and outbound
// starts where inbound ends. Each direction's last row is the other's first
// (a terminal is printed twice), so it's kept once, where it's km 0.
import { foldForSearch } from "../search";
import type { Place, RouteStop } from "../schema";

export type MatrixRow = { km: number; name: string; line: number };

export type MatrixProblem = {
  direction: Direction;
  line: number;
  message: string;
};

type Direction = "inbound" | "outbound";

/** The rows typed for one direction, with a problem for each bad line. */
export function parseMatrixRows(
  text: string,
  direction: Direction,
): { rows: MatrixRow[]; problems: MatrixProblem[] } {
  const rows: MatrixRow[] = [];
  const problems: MatrixProblem[] = [];
  text.split("\n").forEach((raw, i) => {
    const line = i + 1;
    if (!raw.trim()) return;
    const match = /^\s*(\d+)\s*[,\t]\s*(.+?)\s*$/.exec(raw);
    if (!match) {
      problems.push({
        direction,
        line,
        message: "Write the km, a comma, then the name, like “2, Robinsons”.",
      });
      return;
    }
    const km = Number(match[1]);
    const previous = rows.at(-1);
    // Km only go up along the matrix (the UC18 rule).
    if (previous && km <= previous.km) {
      problems.push({
        direction,
        line,
        message: `Check the km: ${km} isn’t more than the line above (${previous.km}).`,
      });
    }
    rows.push({ km, name: match[2]!, line });
  });
  if (rows.length > 0 && rows[0]!.km !== 0) {
    problems.push({
      direction,
      line: rows[0]!.line,
      message: "Fill in km 0: the list starts there.",
    });
  }
  return { rows, problems };
}

/** The place a matrix name means: its name or another name, ignoring case and accents. */
export function placeForName(
  places: readonly Place[],
  name: string,
): Place | undefined {
  const wanted = foldForSearch(name);
  return places.find((place) =>
    [place.name, ...place.names_seen].some(
      (candidate) => foldForSearch(candidate) === wanted,
    ),
  );
}

export type MatrixStops = {
  stops: RouteStop[];
  circuitKm: number;
  problems: MatrixProblem[];
  /** Matrix names with no place yet: add them as places first. */
  unknown: string[];
};

/** The route's stops in loop order, with their km along the whole loop. */
export function stopsFromMatrix(input: {
  lptrpNo: number;
  /** The plate number, kept on each stop when the route already has one. */
  plate?: string;
  inbound: string;
  outbound: string;
  places: readonly Place[];
}): MatrixStops {
  const inbound = parseMatrixRows(input.inbound, "inbound");
  const outbound = parseMatrixRows(input.outbound, "outbound");
  const problems = [...inbound.problems, ...outbound.problems];
  const unknown: string[] = [];

  const first = (rows: MatrixRow[]) => rows[0]?.name;
  const last = (rows: MatrixRow[]) => rows.at(-1)?.name;
  const same = (a?: string, b?: string) =>
    a !== undefined && b !== undefined && foldForSearch(a) === foldForSearch(b);
  if (inbound.rows.length < 2 || outbound.rows.length < 2) {
    problems.push({
      direction: inbound.rows.length < 2 ? "inbound" : "outbound",
      line: 1,
      message: "Each list needs at least 2 landmarks.",
    });
  } else {
    if (!same(last(inbound.rows), first(outbound.rows))) {
      problems.push({
        direction: "outbound",
        line: outbound.rows[0]!.line,
        message: "Start with the landmark the first list ends on.",
      });
    }
    if (!same(last(outbound.rows), first(inbound.rows))) {
      problems.push({
        direction: "outbound",
        line: outbound.rows.at(-1)!.line,
        message: "End with the landmark the first list starts on.",
      });
    }
  }

  const inboundKm = inbound.rows.at(-1)?.km ?? 0;
  const circuitKm = inboundKm + (outbound.rows.at(-1)?.km ?? 0);
  const startKm = { inbound: 0, outbound: inboundKm };
  const stops: RouteStop[] = [];
  for (const [direction, rows] of [
    ["inbound", inbound.rows],
    ["outbound", outbound.rows],
  ] as const) {
    for (const row of rows.slice(0, -1)) {
      const place = placeForName(input.places, row.name);
      if (!place) {
        if (!unknown.includes(row.name)) unknown.push(row.name);
        continue;
      }
      stops.push({
        lptrp_no: input.lptrpNo,
        place_id: place.id,
        chainage_km: ((startKm[direction] + row.km) %
          circuitKm) as RouteStop["chainage_km"],
        printed_direction: direction,
        printed_km: row.km,
        ...(input.plate ? { matrix_plate: input.plate } : {}),
      });
    }
  }
  stops.sort((a, b) => a.chainage_km - b.chainage_km);
  return { stops, circuitKm, problems, unknown };
}

/** A route's stored stops typed back as the matrix prints them, for editing. */
export function matrixText(
  stops: readonly RouteStop[],
  places: readonly Place[],
  circuitKm: number | undefined,
): { inbound: string; outbound: string } {
  const name = (id: string) =>
    places.find((place) => place.id === id)?.name ?? id;
  const lines = (direction: Direction) =>
    stops
      .filter((stop) => stop.printed_direction === direction)
      .sort((a, b) => a.printed_km - b.printed_km)
      .map((stop) => `${stop.printed_km}, ${name(stop.place_id)}`);
  const inbound = lines("inbound");
  const outbound = lines("outbound");
  // Each direction ends at the other's first stop.
  const firstOut = stops.find(
    (s) => s.printed_direction === "outbound" && s.printed_km === 0,
  );
  const firstIn = stops.find(
    (s) => s.printed_direction === "inbound" && s.printed_km === 0,
  );
  if (firstOut && firstIn && circuitKm !== undefined) {
    inbound.push(`${firstOut.chainage_km}, ${name(firstOut.place_id)}`);
    outbound.push(
      `${circuitKm - firstOut.chainage_km}, ${name(firstIn.place_id)}`,
    );
  }
  return { inbound: inbound.join("\n"), outbound: outbound.join("\n") };
}

/**
 * Whether a route's stops were typed from its own matrix, so they can be
 * typed again here: its km 0 is printed km 0. Route 9's aren't: they come
 * from route 7's matrix, starting at Robinsons, printed km 2 (decision 0016),
 * and only the data scripts make them.
 */
export function typedFromOwnMatrix(stops: readonly RouteStop[]): boolean {
  const start = stops.find((stop) => stop.chainage_km === 0);
  return !start || start.printed_km === 0;
}

/** A new place's id from its name: "New Market" is "new-market". */
export function placeIdForName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
