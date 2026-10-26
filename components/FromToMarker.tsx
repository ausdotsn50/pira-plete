import { cx } from "./cx";
import { Icon } from "./Icon";

type FromToMarkerProps = {
  /** "action" is for an action fill: white icons, a lighter dotted line. */
  tone?: "light" | "action";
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
  const onAction = tone === "action";
  return (
    <span
      aria-hidden="true"
      className={cx("relative block w-icon-md shrink-0", className)}
      // 20px icon, 2px gap, the line, 3px gap, 20px icon.
      style={{ height: 45 + length }}
    >
      <span className="absolute top-0 left-0">
        <Icon
          name="radio-button-on"
          tone={onAction ? "on-fill" : "action"}
          className="block"
        />
      </span>
      <span
        className={cx(
          "absolute top-5.5 left-2.25 border-l-2 border-dotted",
          tone === "action" ? "border-action-dots" : "border-marker-dots",
        )}
        style={{ height: length }}
      />
      <span className="absolute left-0" style={{ top: 25 + length }}>
        {onAction ? (
          <Icon name="location-outline" tone="on-fill" className="block" />
        ) : (
          // The get-off marker: a coral (accent) pin with an ink outline,
          // like the get-off stop on the map. Coral alone on white is 3.3:1,
          // so the outline carries the shape.
          <span className="relative block size-icon-md">
            <Icon name="location" tone="accent" className="absolute inset-0" />
            <Icon
              name="location-outline"
              tone="ink"
              className="absolute inset-0"
            />
          </span>
        )}
      </span>
    </span>
  );
}
