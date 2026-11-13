import { AdminShell } from "@/components/admin/AdminShell";
import { FareGuideForm } from "@/components/admin/FareGuideForm";
import { VEHICLE_OPTIONS } from "@/components/admin/fields";

import { saveFareGuide } from "../../actions";
import { requireAdmin } from "../../auth";

// Reads the session cookie on every request.
export const instant = false;

/** A new LTFRB fare guide, in force from its own date (UC21). */
export default async function NewFareGuidePage({
  searchParams,
}: PageProps<"/admin/fare-guides/new">) {
  const admin = await requireAdmin();
  const { vehicle } = await searchParams;
  const known = VEHICLE_OPTIONS.find((option) => option.value === vehicle);
  return (
    <AdminShell
      email={admin.email}
      current="/admin/fare-guides"
      narrow
      parent={{ href: "/admin/fare-guides", label: "Fare guides" }}
      title="New fare guide"
      intro="Copy it from the LTFRB fare guide. It can’t start before today."
    >
      <FareGuideForm
        action={saveFareGuide.bind(null, undefined)}
        initial={{
          vehicle_class: known?.value ?? "",
          effective_from: "",
          source: "",
          base_km: "",
          regular_base: "",
          regular_per_km: "",
        }}
        editing={false}
        cancelHref="/admin/fare-guides"
      />
    </AdminShell>
  );
}
