/**
 * The street map's credit, at the foot of every map sheet (decision 0013):
 * the map itself carries no control in its corner.
 */
export function MapCredit({ className = "mt-4" }: { className?: string }) {
  return (
    <p className={`${className} text-[11px] leading-[1.4] text-muted`}>
      Map:{" "}
      <a href="https://protomaps.com" className="underline">
        Protomaps
      </a>{" "}
      ©{" "}
      <a href="https://openstreetmap.org/copyright" className="underline">
        OpenStreetMap
      </a>
    </p>
  );
}
