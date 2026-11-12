"use client";

import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

import { cx } from "./cx";
import { MapCredit } from "./MapCredit";

type Height = "low" | "half" | "tall";

// Where the sheet's top sits at each height. Tall stops under the Back
// button (16 + 44 + 16px); low leaves the grip and the header showing, so
// the route's name stays on screen while the map shows.
const TOP: Record<Height, string> = {
  tall: "76px",
  half: "50dvh",
  low: "calc(100dvh - var(--route-sheet-low))",
};
const TALL_PX = 76;

// The grip is also a button: each tap moves to the next height, so nobody
// has to drag (WCAG 2.2, 2.5.7).
const NEXT: Record<Height, Height> = { half: "tall", tall: "low", low: "half" };
const GRIP_LABEL: Record<Height, string> = {
  half: "Show more of the route",
  tall: "Show the map",
  low: "Show half of the route",
};

const ORDER: Height[] = ["tall", "half", "low"];
/** A flick faster than this (px per ms) moves one height that way. */
const FLICK = 0.5;
/** How far past the lowest height a drag goes before it closes the sheet. */
const CLOSE_PAST = 64;

type RouteSheetProps = {
  /** What the sheet is, for screen readers: the route's full name. */
  label: string;
  /**
   * The route's name, or its photo card with the name on it: shown even at
   * the lowest height, and where the sheet is dragged from.
   */
  header: ReactNode;
  /** Small print just above the map credit, like a source. */
  footnote?: ReactNode;
  /** Where a pull down from the lowest height goes: the list it came from. */
  closeHref: string;
  /**
   * The height it opens at. Half by default, so a route shows above it;
   * tall where what comes under the header is the point of the page, like
   * a trip's fares.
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
  fromLow: boolean;
};

/**
 * A route page's sheet (board 3B to 3E), and a trip's details (boards F3
 * and F4): it opens at half, so the route shows above it, or tall
 * (opensAt), and drags between three heights, low, half and tall.
 * The content scrolls inside at every height. Dragging down stops at low;
 * only a new pull that starts at low closes it, back to the list, so
 * pulling down to see the map never leaves the page by accident. Back, top
 * left, stays the one button out.
 */
export function RouteSheet({
  label,
  header,
  footnote,
  closeHref,
  opensAt = "half",
  children,
}: RouteSheetProps) {
  const router = useRouter();
  const [height, setHeight] = useState<Height>(opensAt);
  const [dragTop, setDragTop] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const [lowPx, setLowPx] = useState(0);
  const sheet = useRef<HTMLElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  // A drag ends with a click on the grip; that click mustn't also step.
  const justDragged = useRef(false);

  // The lowest height shows the grip and the header, whatever its size.
  useEffect(() => {
    const element = zone.current;
    if (!element) return;
    const measure = () => setLowPx(element.offsetHeight + 8);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const topsPx = (): Record<Height, number> => {
    const viewport = window.innerHeight;
    return { tall: TALL_PX, half: viewport * 0.5, low: viewport - lowPx };
  };

  const close = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.push(closeHref);
      return;
    }
    setClosing(true);
    window.setTimeout(() => router.push(closeHref), 250);
  };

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
      fromLow: height === "low",
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const dy = event.clientY - current.pointerY;
    // A few px is still a tap on the grip.
    if (!current.moved && Math.abs(dy) < 6) return;
    current.moved = true;

    const tops = topsPx();
    // Past low only on a pull that started at low; past tall never. Beyond
    // either edge the sheet follows at a third of the finger's speed.
    const lowest = current.fromLow ? window.innerHeight : tops.low;
    let top = current.startTop + dy;
    if (top < tops.tall) top = tops.tall - (tops.tall - top) / 3;
    if (top > lowest) top = lowest + (top - lowest) / 3;

    const elapsed = Math.max(event.timeStamp - current.lastTime, 1);
    current.velocity = (event.clientY - current.lastY) / elapsed;
    current.lastY = event.clientY;
    current.lastTime = event.timeStamp;
    current.top = top;
    setDragTop(top);
  };

  const onPointerEnd = () => {
    const current = drag.current;
    drag.current = null;
    if (!current?.moved) return;
    justDragged.current = true;
    setDragTop(null);

    const tops = topsPx();
    if (
      current.fromLow &&
      (current.top > tops.low + CLOSE_PAST || current.velocity > FLICK)
    ) {
      close();
      return;
    }
    // A flick moves one height that way; otherwise the nearest height.
    if (Math.abs(current.velocity) > FLICK) {
      const step = current.velocity > 0 ? 1 : -1;
      const index = ORDER.indexOf(height) + step;
      setHeight(ORDER[Math.min(Math.max(index, 0), ORDER.length - 1)]!);
      return;
    }
    const nearest = ORDER.reduce((best, candidate) =>
      Math.abs(tops[candidate] - current.top) <
      Math.abs(tops[best] - current.top)
        ? candidate
        : best,
    );
    setHeight(nearest);
  };

  const onGrip = () => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    setHeight(NEXT[height]);
  };

  const top = closing
    ? "100dvh"
    : dragTop !== null
      ? `${dragTop}px`
      : TOP[height];

  return (
    <section
      ref={sheet}
      aria-label={label}
      // The map frames the route above whichever sheet the page shows; it
      // reads this height (MapCanvas).
      data-map-sheet={height}
      style={{ top, "--route-sheet-low": `${lowPx}px` } as CSSProperties}
      className={cx(
        "absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-sheet border-t border-line bg-surface",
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
        // The finger moves the sheet here, not the page.
        className="shrink-0 touch-none px-5 select-none"
      >
        <button
          type="button"
          aria-label={GRIP_LABEL[height]}
          onClick={onGrip}
          className="-mx-5 flex h-7 w-[calc(100%+40px)] cursor-grab items-center justify-center"
        >
          <span
            aria-hidden="true"
            className="h-[5px] w-10 rounded-pill bg-handle"
          />
        </button>
        {header}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        {children}
        {footnote}
        <MapCredit className={footnote ? "mt-0.5" : undefined} />
      </div>
    </section>
  );
}
