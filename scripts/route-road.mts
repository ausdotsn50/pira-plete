// Draws the road of a route along the streets of the route plan, in order,
// from its terminal and back (docs/route-data-sop.md, step 2). It uses the
// streets of a map and no landmarks. scripts/draw-road.mts runs it.
import { distanceKm } from "../lib/geo";
import { MAX_UNLISTED_KM } from "../lib/route-line";
import { lptrpNameOf, type StreetNames } from "./route-streets.mts";

export type Position = [lng: number, lat: number];

/** A piece of a road on the map. Its name is "" when the map has none. */
export type Road = {
  name: string;
  /** Traffic goes only from the first point of the line to the last. */
  oneway: boolean;
  line: Position[];
};

/** A stretch of the line on one road of the map. */
type Stretch = {
  /** The route plan's name for the road, or null when it lists none. */
  lptrp_name: string | null;
  osm_name: string;
  from_km: number;
  to_km: number;
};

/** The road of a route, and the streets that it is on, in order. */
export type DrawnRoad = {
  coordinates: Position[];
  streets: (Stretch & { start: Position })[];
  /** Where the line goes back along the road that it came from. */
  turnsBack: { km: number; position: Position }[];
};

type StreetMap = {
  roads: readonly Road[];
  /** The map's names for each street of the route plan. */
  streetNames: StreetNames;
  /** Where the places of the route plan are, such as the terminal. */
  places: Readonly<Record<string, Position>>;
};

/** Points closer than this are one point: the map cuts its roads into tiles. */
const TOUCH_KM = 0.0015;
/** The most that a place can be from the nearest road. */
const PLACE_TO_ROAD_KM = 0.15;
/**
 * A km on a road that is not the street the route is on counts as this many,
 * so the line leaves the street only for a short link.
 */
const OFF_STREET_FACTOR = 3;
/** What it costs to leave a street out, in km: only when no road reaches it. */
const SKIP_STREET_KM = 10;

const between = ([aLng, aLat]: Position, [bLng, bLat]: Position) =>
  distanceKm({ lat: aLat, lng: aLng }, { lat: bLat, lng: bLng });

type Edge = { to: number; km: number; name: string };

// ---------- the roads as a network ----------

/** The roads joined where they touch, and the point of each place on them. */
function networkOf(roads: readonly Road[], places: readonly Position[]) {
  // A flat projection, in km: accurate over the few km of a city.
  const kmPerLng = 111.32 * Math.cos((11.25 * Math.PI) / 180);
  const kmPerLat = 110.574;
  const flat = ([lng, lat]: Position) => [lng * kmPerLng, lat * kmPerLat];

  const nodes: Position[] = [];
  const CELL_KM = 0.05;
  const cells = new Map<string, number[]>();
  const cellOf = (value: number) => Math.floor(value / CELL_KM);
  const nodesNear = (
    west: number,
    south: number,
    east: number,
    north: number,
  ) => {
    const found: number[] = [];
    for (let x = cellOf(west - TOUCH_KM); x <= cellOf(east + TOUCH_KM); x++)
      for (let y = cellOf(south - TOUCH_KM); y <= cellOf(north + TOUCH_KM); y++)
        found.push(...(cells.get(`${x},${y}`) ?? []));
    return found;
  };
  const nodeAt = (position: Position): number => {
    const [x, y] = flat(position) as [number, number];
    const same = nodesNear(x, y, x, y).find((id) => {
      const [nx, ny] = flat(nodes[id]!) as [number, number];
      return Math.hypot(nx - x, ny - y) <= TOUCH_KM;
    });
    if (same !== undefined) return same;
    const id = nodes.push(position) - 1;
    const cell = `${cellOf(x)},${cellOf(y)}`;
    cells.set(cell, [...(cells.get(cell) ?? []), id]);
    return id;
  };
  /** How far a point is from a segment, and how far along it (0 to 1). */
  const offSegment = (point: Position, a: Position, b: Position) => {
    const [px, py] = flat(point) as [number, number];
    const [ax, ay] = flat(a) as [number, number];
    const [bx, by] = flat(b) as [number, number];
    const [dx, dy] = [bx - ax, by - ay];
    const squared = dx * dx + dy * dy;
    const t =
      squared === 0
        ? 0
        : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / squared));
    return { km: Math.hypot(ax + t * dx - px, ay + t * dy - py), t };
  };

  const segments = roads.flatMap(({ name, oneway, line }) =>
    line.slice(1).map((b, i) => ({ name, oneway, a: line[i]!, b })),
  );
  for (const { a, b } of segments) {
    nodeAt(a);
    nodeAt(b);
  }
  // Each place becomes a point of the nearest road.
  const placeNodes = places.map((place) => {
    let best = {
      km: PLACE_TO_ROAD_KM,
      position: undefined as Position | undefined,
    };
    for (const { a, b } of segments) {
      const { km, t } = offSegment(place, a, b);
      if (km < best.km)
        best = {
          km,
          position: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])],
        };
    }
    return best.position && nodeAt(best.position);
  });

  const edges: Edge[][] = nodes.map(() => []);
  for (const { name, oneway, a, b } of segments) {
    const [ax, ay] = flat(a) as [number, number];
    const [bx, by] = flat(b) as [number, number];
    // Every point on the segment, such as the end of a side street.
    const onSegment = nodesNear(
      Math.min(ax, bx),
      Math.min(ay, by),
      Math.max(ax, bx),
      Math.max(ay, by),
    )
      .map((id) => ({ id, ...offSegment(nodes[id]!, a, b) }))
      .filter(({ km }) => km <= TOUCH_KM)
      .sort((p, q) => p.t - q.t);
    onSegment.slice(1).forEach(({ id: to }, i) => {
      const from = onSegment[i]!.id;
      const km = between(nodes[from]!, nodes[to]!);
      edges[from]!.push({ to, km, name });
      if (!oneway) edges[to]!.push({ to: from, km, name });
    });
  }
  return { nodes, edges, placeNodes };
}

// ---------- the way through the streets ----------

/** Taken in the order of their cost. */
class Queue {
  private items: { cost: number; state: number }[] = [];
  push(cost: number, state: number) {
    const { items } = this;
    let i = items.push({ cost, state }) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent]!.cost <= items[i]!.cost) break;
      [items[parent], items[i]] = [items[i]!, items[parent]!];
      i = parent;
    }
  }
  pop() {
    const { items } = this;
    const top = items[0];
    const last = items.pop();
    if (items.length === 0 || !last) return top;
    items[0] = last;
    for (let i = 0; ;) {
      const [left, right] = [2 * i + 1, 2 * i + 2];
      let least = i;
      if (left < items.length && items[left]!.cost < items[least]!.cost)
        least = left;
      if (right < items.length && items[right]!.cost < items[least]!.cost)
        least = right;
      if (least === i) return top;
      [items[least], items[i]] = [items[i]!, items[least]!];
      i = least;
    }
  }
}

type Step = { from: number; to: number; km: number; name: string };

/**
 * The cheapest way from one place to the next that goes on each street in
 * order. A state is a point and how many of the streets the way has begun:
 * a road is cheap only while the way is on that street, or begins it.
 */
function wayBetween(
  edges: readonly Edge[][],
  start: number,
  end: number,
  streets: readonly string[],
  streetOf: (name: string) => string | null,
): Step[] | undefined {
  const layers = streets.length + 1;
  const costs = new Float64Array(edges.length * layers).fill(Infinity);
  const cameBy = new Map<number, { state: number; step?: Step }>();
  const queue = new Queue();
  const reach = (
    state: number,
    cost: number,
    by: { state: number; step?: Step },
  ) => {
    if (cost >= costs[state]!) return;
    costs[state] = cost;
    cameBy.set(state, by);
    queue.push(cost, state);
  };
  const first = start * layers;
  const goal = end * layers + streets.length;
  costs[first] = 0;
  queue.push(0, first);
  for (let next = queue.pop(); next; next = queue.pop()) {
    const { cost, state } = next;
    if (state === goal) break;
    if (cost > costs[state]!) continue;
    const from = Math.floor(state / layers);
    const begun = state % layers;
    for (const { to, km, name } of edges[from]!) {
      const step = { from, to, km, name };
      const street = streetOf(name);
      const on = begun > 0 && street === streets[begun - 1];
      reach(to * layers + begun, cost + km * (on ? 1 : OFF_STREET_FACTOR), {
        state,
        step,
      });
      if (begun < streets.length && street === streets[begun])
        reach(to * layers + begun + 1, cost + km, { state, step });
    }
    if (begun < streets.length)
      reach(state + 1, cost + SKIP_STREET_KM, { state });
  }
  if (costs[goal] === Infinity) return undefined;
  const steps: Step[] = [];
  for (let state = goal; state !== first;) {
    const by = cameBy.get(state)!;
    if (by.step) steps.unshift(by.step);
    state = by.state;
  }
  return steps;
}

/**
 * The road of a route: along the streets of the route plan's sequence, in
 * order, in the direction that traffic goes. Every name in the sequence that
 * isn't in `streetNames` is a place, such as the terminal at both ends.
 */
export function drawRoad(
  sequence: readonly string[],
  { roads, streetNames, places }: StreetMap,
): DrawnRoad {
  const isStreet = (name: string) => name in streetNames;
  const lptrpNames = new Map(
    roads.map(({ name }) => [name, lptrpNameOf(streetNames, name)]),
  );
  const streetOf = (name: string) => lptrpNames.get(name) ?? null;
  const stops = sequence.filter((name) => !isStreet(name));
  const { nodes, edges, placeNodes } = networkOf(
    roads,
    stops.map((name) => {
      const position = places[name];
      if (!position) {
        throw new Error(
          `No position for "${name}", and no street with that name: add it to PLACES or STREETS in scripts/route-streets.mts`,
        );
      }
      return position;
    }),
  );
  const nodeOf = (index: number): number => {
    const node = placeNodes[index];
    if (node === undefined) {
      throw new Error(
        `"${stops[index]}" is more than ${PLACE_TO_ROAD_KM * 1000} m from every road`,
      );
    }
    return node;
  };

  const steps: Step[] = [];
  let stop = 0;
  let streets: string[] = [];
  for (const name of sequence.slice(1)) {
    if (isStreet(name)) {
      streets.push(name);
      continue;
    }
    const way = wayBetween(
      edges,
      nodeOf(stop),
      nodeOf(stop + 1),
      streets,
      streetOf,
    );
    if (!way) {
      throw new Error(`No road goes from "${stops[stop]}" to "${name}"`);
    }
    steps.push(...way);
    stop += 1;
    streets = [];
  }

  const drawn: DrawnRoad = {
    coordinates: [nodes[steps[0]!.from]!],
    streets: [],
    turnsBack: [],
  };
  let km = 0;
  for (const [
    i,
    { from: startNode, to, km: stepKm, name },
  ] of steps.entries()) {
    if (steps[i - 1]?.from === to)
      drawn.turnsBack.push({ km, position: drawn.coordinates.at(-1)! });
    const last = drawn.streets.at(-1);
    const from = km;
    km += stepKm;
    drawn.coordinates.push(nodes[to]!);
    if (last && last.osm_name === name) last.to_km = km;
    else
      drawn.streets.push({
        lptrp_name: streetOf(name),
        osm_name: name,
        from_km: from,
        to_km: km,
        start: nodes[startNode]!,
      });
  }
  return drawn;
}

/**
 * Whether a stretch of the line starts a street of the route plan. A street
 * counts once for all its stretches in a row, such as San Jose Road and
 * Airport Road, which are one street in the route plan.
 */
export const startsStreet = (
  streets: readonly Pick<Stretch, "lptrp_name">[],
  i: number,
): boolean =>
  streets[i]!.lptrp_name !== null &&
  streets[i]!.lptrp_name !==
    streets.slice(0, i).findLast((street) => street.lptrp_name !== null)
      ?.lptrp_name;

/**
 * The streets of the route plan that the line misses, and the streets that it
 * adds: a listed one out of order, or a road that isn't listed and is too long
 * to be only a link between two streets.
 */
export function compareStreets<T extends Stretch>(
  sequence: readonly string[],
  streets: readonly T[],
): { missed: string[]; added: T[] } {
  // A street with a place in the middle of it is listed twice in a row.
  const listed = sequence.filter((name, i) => name !== sequence[i - 1]);
  const onLine = streets.filter(({ lptrp_name, from_km, to_km }, i) =>
    lptrp_name === null
      ? to_km - from_km > MAX_UNLISTED_KM
      : startsStreet(streets, i),
  );
  // The most streets that both have in the same order: `most[i][j]` counts
  // them from listed[i] and onLine[j] on.
  const most = Array.from({ length: listed.length + 1 }, () =>
    new Array<number>(onLine.length + 1).fill(0),
  );
  for (let i = listed.length - 1; i >= 0; i--)
    for (let j = onLine.length - 1; j >= 0; j--)
      most[i]![j] =
        listed[i] === onLine[j]!.lptrp_name
          ? most[i + 1]![j + 1]! + 1
          : Math.max(most[i + 1]![j]!, most[i]![j + 1]!);

  const missed: string[] = [];
  const added: T[] = [];
  let i = 0;
  let j = 0;
  while (i < listed.length || j < onLine.length) {
    if (i < listed.length && listed[i] === onLine[j]?.lptrp_name) {
      i++;
      j++;
    } else if (
      j >= onLine.length ||
      (i < listed.length && most[i + 1]![j]! >= most[i]![j + 1]!)
    ) {
      missed.push(listed[i++]!);
    } else {
      added.push(onLine[j++]!);
    }
  }
  return { missed, added };
}
