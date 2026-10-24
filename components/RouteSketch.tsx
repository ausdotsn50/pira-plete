// The route sketch (decision 0007): the traced line drawn as SVG on the
// server, framed on one trip. No map library and no client JavaScript; the
// shapes come from route data (lib/route-sketch.ts), and the arrows are
// Ionicons.
import { useId } from "react";

import {
  LABEL_PX,
  MAIN_LABEL_PX,
  type Sketch,
  type SketchStop,
} from "@/lib/route-sketch";

import { Icon } from "./Icon";

type RouteSketchProps = {
  sketch: Sketch;
  /** Read out as the picture's name, for example "Route 7 … highlighted". */
  title: string;
};

const ARROW_PX = 12;

// Dot sizes in px, from the design system's map styles: stops have a 2.5px
// asphalt ring (kerb when off the trip), boarding a 5px ring, getting off a
// wheel fill.
function StopDot({ stop }: { stop: SketchStop }) {
  switch (stop.role) {
    case "board":
      return (
        <circle
          cx={stop.x}
          cy={stop.y}
          r={7}
          strokeWidth={5}
          className="fill-surface stroke-asphalt"
        />
      );
    case "getOff":
      return (
        <circle
          cx={stop.x}
          cy={stop.y}
          r={8}
          strokeWidth={2.5}
          className="fill-wheel stroke-asphalt"
        />
      );
    case "trip":
      return (
        <circle
          cx={stop.x}
          cy={stop.y}
          r={5.5}
          strokeWidth={2.5}
          className="fill-surface stroke-asphalt"
        />
      );
    case "route":
      return (
        <circle
          cx={stop.x}
          cy={stop.y}
          r={5.5}
          strokeWidth={2.5}
          className="fill-surface stroke-kerb"
        />
      );
  }
}

const ROLE_WORD: Partial<Record<SketchStop["role"], string>> = {
  board: "Board",
  getOff: "Get off",
};

function StopLabel({ stop }: { stop: SketchStop }) {
  const role = ROLE_WORD[stop.role];
  return (
    <text
      x={stop.labelX}
      y={stop.labelY}
      dy="0.35em"
      textAnchor={stop.labelAnchor}
      fontSize={role ? MAIN_LABEL_PX : LABEL_PX}
      // A surface halo keeps the label readable where it crosses a line.
      strokeWidth={4}
      paintOrder="stroke"
      className={
        role
          ? "fill-asphalt stroke-surface font-bold"
          : "fill-asphalt stroke-surface"
      }
    >
      {stop.name}
      {role && (
        <tspan dx={6} fontSize={13} className="fill-kerb font-normal">
          {role}
        </tspan>
      )}
    </text>
  );
}

/** The route with one trip highlighted, on a bordered panel. */
export function RouteSketch({ sketch, title }: RouteSketchProps) {
  const titleId = useId();
  return (
    <svg
      role="img"
      aria-labelledby={titleId}
      viewBox={`0 0 ${sketch.width} ${sketch.height}`}
      className="block h-auto w-full rounded-card border border-line bg-surface"
    >
      <title id={titleId}>{title}</title>
      <path
        d={sketch.routePath}
        fill="none"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-route-off"
      />
      <path
        d={sketch.tripPath}
        fill="none"
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-asphalt"
      />
      <path
        d={sketch.tripPath}
        fill="none"
        strokeWidth={2}
        strokeDasharray="6 6"
        className="stroke-wheel"
      />
      {sketch.arrows.map((arrow, i) => (
        <g
          key={i}
          transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.angle})`}
        >
          <circle
            r={8}
            strokeWidth={1.5}
            className="fill-surface stroke-asphalt"
          />
          <g transform={`translate(${-ARROW_PX / 2} ${-ARROW_PX / 2})`}>
            <Icon name="chevron-forward" size={ARROW_PX} />
          </g>
        </g>
      ))}
      {sketch.stops.map((stop) => (
        <StopDot key={stop.placeId} stop={stop} />
      ))}
      {sketch.stops
        .filter((stop) => stop.labelled)
        .map((stop) => (
          <StopLabel key={stop.placeId} stop={stop} />
        ))}
    </svg>
  );
}
