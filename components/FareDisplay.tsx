import type { Fare } from "@/lib/fare";

import { Money } from "./Money";

/**
 * The two official fares on the Fare tab (UC02, UC04): the regular fare
 * large, and the student, senior and PWD fare beside it. Always both, with
 * no toggle: students are a large share of commuters.
 */
export function FareDisplay({ fare }: { fare: Fare }) {
  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
      <p className="flex flex-col gap-1">
        <Money amount={fare.regular} className="fare-display" />
        <span className="small text-muted">regular</span>
      </p>
      <p className="flex flex-col gap-1">
        <Money amount={fare.discounted} className="fare-discount" />
        <span className="small text-muted">student / senior / PWD</span>
      </p>
    </div>
  );
}
