import { redirect } from "next/navigation";

import { AdminShell } from "@/components/admin/AdminShell";
import { FareGuideForm } from "@/components/admin/FareGuideForm";
import { VEHICLE_OPTIONS } from "@/components/admin/fields";
import { fareGuideFields, guideStatus } from "@/lib/admin/fare-guide-form";
import { fingerprint } from "@/lib/admin/fingerprint";
import { listGuides } from "@/lib/admin/store";
import { formatDate, manilaDate } from "@/lib/dates";

import { saveFareGuide } from "../../../actions";
import { db, requireAdmin } from "../../../auth";
import { guideFor } from "../../guide-data";

// Reads the session cookie and the database on every request.
export const instant = false;

/** Correct a fare guide before it takes effect (UC23); one in force can't. */
export default async function EditFareGuidePage({
  params,
}: PageProps<"/admin/fare-guides/[id]/edit">) {
  const admin = await requireAdmin();
  const guide = await guideFor((await params).id);
  const status = guideStatus(
    guide,
    await listGuides(db()),
    manilaDate(new Date()),
  );
  if (status !== "scheduled") redirect(`/admin/fare-guides/${guide.id}`);
  // What the form was opened with: the save refuses to write over a newer
  // correction, and a save gives a fresh form (Next keeps this page alive).
  const opened = fingerprint(guide);
  const vehicle =
    VEHICLE_OPTIONS.find((option) => option.value === guide.vehicle_class)
      ?.label ?? guide.vehicle_class;
  return (
    <AdminShell
      email={admin.email}
      current="/admin/fare-guides"
      narrow
      parent={{
        href: `/admin/fare-guides/${guide.id}`,
        label: `${vehicle}, from ${formatDate(guide.effective_from, { short: true })}`,
      }}
      title="Correct the fare guide"
      intro="It isn’t in force yet. Its vehicle type stays; its date can’t move before today."
    >
      <FareGuideForm
        key={opened}
        action={saveFareGuide.bind(null, { id: guide.id, opened })}
        initial={fareGuideFields(guide)}
        editing
        cancelHref={`/admin/fare-guides/${guide.id}`}
      />
    </AdminShell>
  );
}
