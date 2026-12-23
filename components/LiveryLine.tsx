import { VEHICLE_WORDS } from "@/lib/route-words";
import type { VehicleClass } from "@/lib/schema";

/**
 * The route's vehicle in words: "Yellow jeepney, traditional PUJ", or just
 * "Traditional PUJ" while the colour isn't known. The colour is always a word.
 */
export function liveryText(vehicleClass: VehicleClass, colour?: string) {
  const text = colour
    ? `${colour} jeepney, ${VEHICLE_WORDS[vehicleClass]}`
    : VEHICLE_WORDS[vehicleClass];
  return text.charAt(0).toUpperCase() + text.slice(1);
}

type LiveryLineProps = {
  vehicleClass: VehicleClass;
  /** The livery colour as a word, when it's known ("yellow"). */
  colour?: string;
};

/** The route's vehicle in words, as a caption (see liveryText). */
export function LiveryLine({ vehicleClass, colour }: LiveryLineProps) {
  return (
    <span className="caption text-muted">
      {liveryText(vehicleClass, colour)}
    </span>
  );
}
