import { notFound } from "next/navigation";

import { Button } from "@/components/Button";
import { ErrorPanel } from "@/components/ErrorPanel";
import { Icon, type IconName, type IconTone } from "@/components/Icon";
import { InfoNote } from "@/components/InfoNote";
import { IONICONS } from "@/components/icons.generated";
import { Money } from "@/components/Money";
import { centavos } from "@/lib/types";

// A check page for the design foundation (#6): the fare type with its peso
// sign, tabular figures and the Ionicons. Local builds and previews only.

const ICON_NAMES = Object.keys(IONICONS) as IconName[];

const TONES: IconTone[] = [
  "asphalt",
  "kerb",
  "civic",
  "civic-dark",
  "sail",
  "error",
  "field",
];
// These two are for dark grounds: on-fill on civic and asphalt, wheel on asphalt.
const TONES_ON_ASPHALT: IconTone[] = ["on-fill", "wheel"];

// Fares of different widths, to show the digits line up.
const COLUMN = [1125, 1600, 2325, 10600].map((amount) => centavos(amount));

export default function DesignPage() {
  if (process.env.VERCEL_ENV === "production") notFound();

  return (
    <main className="mx-auto w-full max-w-screen space-y-8 p-6">
      <h1 className="page-title">Design check</h1>

      <section className="space-y-2">
        <h2 className="section-title">Fare</h2>
        <Money amount={centavos(1525)} className="fare-display" />
        <p className="small text-kerb">
          fare-display, 48/800. The ₱ comes from Noto Sans Peso, the digits from
          Atkinson Hyperlegible Next.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="section-title">Tabular figures</h2>
        <ul className="body w-fit text-right">
          {COLUMN.map((amount) => (
            <li key={amount}>
              <Money amount={amount} />
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="section-title">Icons</h2>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
          {ICON_NAMES.map((name) => (
            <li key={name} className="caption flex items-center gap-2">
              <Icon name={name} />
              {name}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="section-title">Tones</h2>
        <ul className="flex flex-wrap gap-4">
          {TONES.map((tone) => (
            <li key={tone} className="caption flex items-center gap-1">
              <Icon name="information-circle-outline" tone={tone} />
              {tone}
            </li>
          ))}
        </ul>
        <ul className="flex flex-wrap gap-4 rounded-control bg-asphalt p-3">
          {TONES_ON_ASPHALT.map((tone) => (
            <li
              key={tone}
              className="caption flex items-center gap-1 text-on-fill"
            >
              <Icon name="information-circle" tone={tone} />
              {tone}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="section-title">Info note (H10)</h2>
        <InfoNote>
          Map not available — showing the route without the map
        </InfoNote>
        <p className="small text-kerb">
          Shown on trip pages when the map can&apos;t load (W5 wires it up).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="section-title">Load error (H17)</h2>
        <ErrorPanel
          icon={
            <Icon
              name="warning-outline"
              size={22}
              tone="sail"
              className="shrink-0"
            />
          }
          action={<Button>Try again</Button>}
        />
      </section>
    </main>
  );
}
