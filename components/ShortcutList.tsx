"use client";

// Part of the TripSearch island: what the Saved and Recent tabs hold (UC11).
// Read from this phone only. A saved place or recent trip is a row that picks,
// with its × beside it: a saved place fills the field, a recent trip opens the
// fare. New, Set Home and Set Work are action rows above the saved places.
import { useState, type MouseEvent, type ReactNode } from "react";

import type { Landmark } from "@/lib/search";
import {
  removeRecent,
  removeSaved,
  savedDetail,
  type SavedPlace,
} from "@/lib/shortcuts";

import { cx } from "./cx";
import { ACTION_ROW, ACTION_TEXT, ROW, ROW_ICON, ROW_TEXT } from "./search-row";
import { updateShortcuts, useShortcuts } from "./shortcuts-store";

type Row = {
  key: string;
  /** What a screen reader hears for the row. */
  label: string;
  /** The item's name in "Remove … from …". */
  name: string;
  title: ReactNode;
  detail?: string;
  /** Instead of the list's icon. */
  icon?: ReactNode;
  onPick: () => void;
  /**
   * Takes the item off this phone: false when the phone wouldn't store the
   * change. A row without one is an action, with no × to show.
   */
  remove?: () => boolean;
};

function ShortcutRows({
  rows,
  group,
  empty,
  icon,
  removeIcon,
}: {
  rows: readonly Row[];
  /** "saved places" or "recent trips". */
  group: string;
  empty?: string;
  icon: ReactNode;
  removeIcon: ReactNode;
}) {
  // Read out after a removal, since the row just disappears.
  const [removed, setRemoved] = useState("");

  // The row goes, so focus moves to the last button of the row that takes its
  // place, or to the panel when that was the last row.
  const remove = (event: MouseEvent<HTMLButtonElement>, row: Row) => {
    const item = event.currentTarget.closest("li");
    const neighbour = item?.nextElementSibling ?? item?.previousElementSibling;
    const panel = event.currentTarget.closest<HTMLElement>('[role="tabpanel"]');
    if (!row.remove?.()) return;
    setRemoved(`${row.name} removed from ${group}.`);
    (
      neighbour?.querySelector<HTMLElement>("button:last-child") ?? panel
    )?.focus();
  };

  return (
    <>
      <p role="status" className="sr-only">
        {removed}
      </p>
      {rows.length === 0 ? (
        <p className="small pt-3 text-center text-muted">{empty}</p>
      ) : (
        <ul>
          {rows.map((row) => (
            <li key={row.key} className="flex items-stretch">
              <button
                type="button"
                aria-label={row.label}
                onClick={row.onPick}
                className={
                  row.remove ? cx(ROW, "min-h-control-lg") : ACTION_ROW
                }
              >
                <span aria-hidden="true" className={ROW_ICON}>
                  {row.icon ?? icon}
                </span>
                {row.remove ? (
                  <span className={cx(ROW_TEXT, "py-2")}>
                    <span className="body">{row.title}</span>
                    {row.detail && (
                      <span className="small text-muted">{row.detail}</span>
                    )}
                  </span>
                ) : (
                  <span className={ACTION_TEXT}>{row.title}</span>
                )}
              </button>
              {row.remove && (
                <button
                  type="button"
                  aria-label={`Remove ${row.name} from ${group}`}
                  onClick={(event) => remove(event, row)}
                  className="flex min-w-tap shrink-0 cursor-pointer items-center justify-end border-b border-divider"
                >
                  {removeIcon}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const sameName = (a: string, b: string) =>
  a.toLocaleLowerCase() === b.toLocaleLowerCase();

export function SavedList({
  landmarks,
  excludeId,
  onPick,
  onAdd,
  icon,
  addIcon,
  homeIcon,
  workIcon,
  removeIcon,
}: {
  landmarks: readonly Landmark[];
  /** Where the commuter boards, left out while filling To. */
  excludeId?: string;
  onPick: (landmark: Landmark) => void;
  /** New (no name yet), Set Home or Set Work. */
  onAdd: (preset?: string) => void;
  icon: ReactNode;
  addIcon: ReactNode;
  homeIcon: ReactNode;
  workIcon: ReactNode;
  removeIcon: ReactNode;
}) {
  const { saved } = useShortcuts();
  const byId = new Map(landmarks.map((landmark) => [landmark.id, landmark]));

  const placeRow = (
    item: SavedPlace,
    landmark: Landmark,
    rowIcon?: ReactNode,
  ): Row => ({
    key: landmark.id,
    label:
      item.label === landmark.name
        ? landmark.name
        : `${item.label}, ${landmark.name}`,
    name: item.label,
    title: item.label,
    detail: savedDetail(item.label, landmark),
    icon: rowIcon,
    onPick: () => onPick(landmark),
    remove: () =>
      updateShortcuts((shortcuts) => removeSaved(shortcuts, landmark.id)),
  });

  // Home and Work keep their place: the saved place once it's set, and the
  // action until then. Set but left out for now (it's where you board): no row.
  const slot = (preset: string, rowIcon: ReactNode): Row[] => {
    const item = saved.find((other) => sameName(other.label, preset));
    const landmark = item && byId.get(item.placeId);
    if (item && landmark) {
      return landmark.id === excludeId
        ? []
        : [placeRow(item, landmark, rowIcon)];
    }
    return [
      {
        key: `set-${preset}`,
        label: `Set ${preset}`,
        name: preset,
        title: `Set ${preset}`,
        icon: rowIcon,
        onPick: () => onAdd(preset),
      },
    ];
  };

  // Only what's still on a shown route.
  const others = saved.flatMap((item): Row[] => {
    const landmark = byId.get(item.placeId);
    if (
      !landmark ||
      landmark.id === excludeId ||
      sameName(item.label, "Home") ||
      sameName(item.label, "Work")
    ) {
      return [];
    }
    return [placeRow(item, landmark)];
  });

  return (
    <ShortcutRows
      rows={[
        {
          key: "new",
          label: "New saved place",
          name: "New",
          title: "New",
          icon: addIcon,
          onPick: () => onAdd(),
        },
        ...slot("Home", homeIcon),
        ...slot("Work", workIcon),
        ...others,
      ]}
      group="saved places"
      icon={icon}
      removeIcon={removeIcon}
    />
  );
}

export function RecentList({
  landmarks,
  onPick,
  icon,
  removeIcon,
}: {
  landmarks: readonly Landmark[];
  onPick: (from: Landmark, to: Landmark) => void;
  icon: ReactNode;
  removeIcon: ReactNode;
}) {
  const { recent } = useShortcuts();
  const byId = new Map(landmarks.map((landmark) => [landmark.id, landmark]));

  // Only what's still on a shown route.
  const rows = recent.flatMap((trip): Row[] => {
    const from = byId.get(trip.from);
    const to = byId.get(trip.to);
    if (!from || !to) return [];
    const name = `${from.name} to ${to.name}`;
    return [
      {
        key: `${trip.from}>${trip.to}`,
        label: name,
        name,
        title: `${from.name} → ${to.name}`,
        onPick: () => onPick(from, to),
        remove: () =>
          updateShortcuts((shortcuts) => removeRecent(shortcuts, trip)),
      },
    ];
  });

  return (
    <ShortcutRows
      rows={rows}
      group="recent trips"
      empty="No recent trips yet. Trips you open show here."
      icon={icon}
      removeIcon={removeIcon}
    />
  );
}
