import { formatWholePeso, wholePeso } from "@/lib/money";
import type { Centavos } from "@/lib/types";

import { Icon } from "./Icon";

type PayBoxProps = {
  regular: Centavos;
  discounted: Centavos;
};

/**
 * The whole-peso amount to have ready (UC10), under the official fares and
 * their source, which stay shown as they are. Drivers collect whole pesos,
 * so ₱12.75 reads as "₱13 for student / senior / PWD". When both fares are
 * already whole pesos, the line shows them as they are.
 */
export function PayBox({ regular, discounted }: PayBoxProps) {
  return (
    <p className="flex items-center gap-3 rounded-control bg-action-tint px-3.5 py-3 text-[15px] leading-[1.4] font-bold text-action-dark">
      <Icon
        name="cash-outline"
        size={26}
        tone="action-dark"
        className="shrink-0"
      />
      <span>
        Have {formatWholePeso(wholePeso(regular))} ready for regular,{" "}
        {formatWholePeso(wholePeso(discounted))} for student / senior / PWD
      </span>
    </p>
  );
}
