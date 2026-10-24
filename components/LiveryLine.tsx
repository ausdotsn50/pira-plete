import type { VehicleClass } from "@/lib/schema";

const CLASS_WORDS: Record<VehicleClass, string> = {
  traditional_puj: "traditional PUJ",
  modern_puj: "modern PUJ",
};

type LiveryLineProps = {
  vehicleClass: VehicleClass;
  /** The livery colour as a word, when it's known ("yellow"). */
  colour?: string;
};

/**
 * The route's vehicle in words: "yellow jeepney, traditional PUJ", or just
 * "Traditional PUJ" while the colour isn't known. The colour is always a word.
 */
export function LiveryLine({ vehicleClass, colour }: LiveryLineProps) {
  const text = colour
    ? `${colour} jeepney, ${CLASS_WORDS[vehicleClass]}`
    : CLASS_WORDS[vehicleClass];
  return (
    <span className="caption text-kerb">
      {text.charAt(0).toUpperCase() + text.slice(1)}
    </span>
  );
}
