"use client";

import {
  type CSSProperties,
  type DragEvent,
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { cx } from "./cx";
import { MapCredit } from "./MapCredit";

type Height = "low" | "half" | "tall";

// Where the sheet's top sits at each height. Tall stops under the Back
// button (16 + 44 + 16px); half at the middle of the screen; low leaves the
// grip and the header showing, so the sheet's title stays on screen while
// the map shows. A sheet shorter than tall or half stops at its own height
// (--route-sheet-fit), so it never shows empty white under its content.
const TOP: Record<Height, string> = {
  tall: "max(76px, calc(100dvh - var(--route-sheet-fit)))",
  half: "max(50dvh, calc(100dvh - var(--route-sheet-fit)))",
  low: "calc(100dvh - var(--route-sheet-low))",
};
const TALL_PX = 76;

// Before the sheet is measured (the server's HTML, until it hydrates), the
// same heights as a cap on its own height: the browser stops it at its
// content or at the cap, whichever is lower, so it opens where it'll stay.
const CAP: Record<"half" | "tall", string> = {
  tall: `calc(100dvh - ${TALL_PX}px)`,
  half: "50dvh",
};

// The grip is also a button: each tap moves to the next height, so nobody
// has to drag (WCAG 2.2, 2.5.7). Its name says what the tap shows.
const GRIP_LABEL: Record<Height, string> = {
  tall: "Show more",
  half: "Show more",
  low: "Show the map",
};

const ORDER: Height[] = ["tall", "half", "low"];
/** A flick faster than this (px per ms) moves one height that way. */
const FLICK = 0.5;

type RouteSheetProps = {
  /** What the sheet is, for screen readers: the route's full name. */
  label: string;
  /**
   * The sheet's title: a route's name, its photo card with the name on it,
   * or the trip options' heading. Shown even at the lowest height, and where
   * the sheet is dragged from.
   */
  header: ReactNode;
  /** Small print just above the map credit, like a source. */
  footnote?: ReactNode;
  /**
   * The height it opens at. Half by default, so the route or the ride shows
   * above it; tall where what comes under the header is the point of the
   * page, like a trip's fares. Either way, never taller than its content.
   */
  opensAt?: "half" | "tall";
  children: ReactNode;
};

type Drag = {
  pointerY: number;
  startTop: number;
  top: number;
  lastY: number;
  lastTime: number;
  velocity: number;
  moved: boolean;
};

/**
 * The sheet over the map on a route's page (boards 3B to 3E), a trip's
 * options (boards F1 and F2) and its details (boards F3 and F4). It drags
 * between three heights, low, half and tall, and its content scrolls inside
 * at every height, so a long list of routes never covers the whole map.
 *
 * Low is a floor: dragging down stops there, with the grip and the header
 * still showing to drag back up. The sheet never leaves the page by a drag;
 * Back, top left, is the one way out.
 */
export function RouteSheet({
  label,
  header,
  footnote,
  opensAt = "half",
  children,
}: RouteSheetProps) {
  const [height, setHeight] = useState<Height>(opensAt);
  const [dragTop, setDragTop] = useState<number | null>(null);
  // The sheet's own height with all its content, and its height at low; 0
  // until measured on the client.
  const [fitPx, setFitPx] = useState(0);
  const [lowPx, setLowPx] = useState(0);
  // Whether the content is taller than half the screen, so tall is a
  // height of its own; a short sheet has only half and low.
  const [canGrow, setCanGrow] = useState(true);
  const sheet = useRef<HTMLElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  // A drag ends with a click on the grip; that click mustn't also step.
  const justDragged = useRef(false);

  // Measured before the first paint after hydration, and again whenever the
  // header or the content changes size, or the window does.
  useLayoutEffect(() => {
    const top = zone.current;
    const rest = content.current;
    if (!top || !rest) return;
    const measure = () => {
      // The 1px is the sheet's top border.
      const fit = 1 + top.offsetHeight + rest.offsetHeight;
      setFitPx(fit);
      setLowPx(top.offsetHeight + 8);
      setCanGrow(fit > window.innerHeight * 0.5 + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(top);
    observer.observe(rest);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const topsPx = (): Record<Height, number> => {
    const viewport = window.innerHeight;
    const fitTop = viewport - fitPx;
    return {
      tall: Math.max(TALL_PX, fitTop),
      half: Math.max(viewport * 0.5, fitTop),
      low: viewport - lowPx,
    };
  };
  // The heights this sheet has: tall only when it's higher than half.
  const heights = (): Height[] =>
    canGrow ? ORDER : ORDER.filter((h) => h !== "tall");
  // A short sheet opened "tall" sits at its own height, which is half.
  const current = (): Height => (heights().includes(height) ? height : "half");

  const next = (from: Height): Height =>
    from === "low" ? "half" : from === "half" && canGrow ? "tall" : "low";

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const top = sheet.current?.getBoundingClientRect().top ?? 0;
    drag.current = {
      pointerY: event.clientY,
      startTop: top,
      top,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      velocity: 0,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const moving = drag.current;
    if (!moving) return;
    const dy = event.clientY - moving.pointerY;
    // A few px is still a tap on the grip.
    if (!moving.moved && Math.abs(dy) < 6) return;
    moving.moved = true;

    // Past tall or low, the sheet follows at a third of the finger's speed,
    // and springs back on release.
    const tops = topsPx();
    let top = moving.startTop + dy;
    if (top < tops.tall) top = tops.tall - (tops.tall - top) / 3;
    if (top > tops.low) top = tops.low + (top - tops.low) / 3;

    const elapsed = Math.max(event.timeStamp - moving.lastTime, 1);
    moving.velocity = (event.clientY - moving.lastY) / elapsed;
    moving.lastY = event.clientY;
    moving.lastTime = event.timeStamp;
    moving.top = top;
    setDragTop(top);
  };

  const onPointerEnd = () => {
    const ended = drag.current;
    drag.current = null;
    if (!ended?.moved) return;
    justDragged.current = true;
    setDragTop(null);

    const tops = topsPx();
    const shown = heights();
    // A flick moves one height that way; otherwise the nearest height.
    if (Math.abs(ended.velocity) > FLICK) {
      const step = ended.velocity > 0 ? 1 : -1;
      const index = shown.indexOf(current()) + step;
      setHeight(shown[Math.min(Math.max(index, 0), shown.length - 1)]!);
      return;
    }
    const nearest = shown.reduce((best, candidate) =>
      Math.abs(tops[candidate] - ended.top) < Math.abs(tops[best] - ended.top)
        ? candidate
        : best,
    );
    setHeight(nearest);
  };

  // A photo or a link in the header would start the browser's own drag of
  // it, which cancels the sheet's: the sheet would stop under the finger.
  const onDragStart = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const onGrip = () => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    setHeight(next(current()));
  };

  const measured = fitPx > 0;
  const style = measured
    ? {
        top: dragTop !== null ? `${dragTop}px` : TOP[height],
        "--route-sheet-fit": `${fitPx}px`,
        "--route-sheet-low": `${lowPx}px`,
      }
    : { maxHeight: CAP[opensAt] };

  return (
    <section
      ref={sheet}
      aria-label={label}
      // The map frames the route above whichever sheet the page shows; it
      // reads this height (MapCanvas).
      data-map-sheet={current()}
      style={style as CSSProperties}
      className={cx(
        "absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-sheet border-t border-line bg-surface",
        measured &&
          dragTop === null &&
          "transition-[top] duration-250 ease-out motion-reduce:transition-none",
      )}
    >
      <div
        ref={zone}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDragStart={onDragStart}
        // The finger moves the sheet here, not the page.
        className="shrink-0 touch-none px-5 select-none"
      >
        <button
          type="button"
          aria-label={GRIP_LABEL[next(current())]}
          onClick={onGrip}
          className="-mx-5 flex h-7 w-[calc(100%+40px)] cursor-grab items-center justify-center"
        >
          <span
            aria-hidden="true"
            className="h-1.25 w-10 rounded-pill bg-handle"
          />
        </button>
        {header}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* flow-root keeps the first child's top margin inside, so the
            measured height includes it. */}
        <div
          ref={content}
          className="flow-root px-5 pb-[max(20px,env(safe-area-inset-bottom))]"
        >
          {children}
          {footnote}
          <MapCredit className={footnote ? "mt-0.5" : undefined} />
        </div>
      </div>
    </section>
  );
}
