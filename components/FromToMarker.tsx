import { cx } from "./cx";
import { Icon } from "./Icon";

type FromToMarkerProps = {
  /** "civic" is for the blue trip header: white icons, a lighter dotted line. */
  tone?: "light" | "civic";
  /** The dotted line in px: 35 beside the EndpointCard's fields, 25 on the trip header. */
  length?: number;
  className?: string;
};

/**
 * Where you board, a dotted line, where you get off. Decorative: the fields
 * beside it carry the labels. The line is a CSS border, not a drawn shape.
 */
export function FromToMarker({
  tone = "light",
  length = 35,
  className,
}: FromToMarkerProps) {
  const iconTone = tone === "civic" ? "on-fill" : "asphalt";
  return (
    <span
      aria-hidden="true"
      className={cx("relative block w-icon-md shrink-0", className)}
      // 20px icon, 2px gap, the line, 3px gap, 20px icon.
      style={{ height: 45 + length }}
    >
      <span className="absolute top-0 left-0">
        <Icon name="radio-button-on" tone={iconTone} className="block" />
      </span>
      <span
        className={cx(
          "absolute top-5.5 left-2.25 border-l-2 border-dotted",
          tone === "civic" ? "border-civic-dots" : "border-marker-dots",
        )}
        style={{ height: length }}
      />
      <span className="absolute left-0" style={{ top: 25 + length }}>
        <Icon name="location-outline" tone={iconTone} className="block" />
      </span>
    </span>
  );
}
