// The route page (boards 2B and 2C), rendered to HTML from the real data:
// a route with only its LPTRP row, and route 7 with its matrix.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import RoutePage, {
  generateStaticParams,
} from "@/app/(map)/routes/[slug]/page";

// The sheet closes back to the list through the router, which needs the app
// mounted; notFound stays real, so an unknown route still throws.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
}));

const render = async (slug: string) =>
  renderToStaticMarkup(
    await RoutePage({
      params: Promise.resolve({ slug }),
    } as PageProps<"/routes/[slug]">),
  );

// Text only, with tags removed, to read the page as a screen reader would.
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("the route pages", () => {
  it("are built for every LPTRP route, complete or not", () => {
    const slugs = generateStaticParams().map((param) => param.slug);
    expect(slugs).toHaveLength(20);
    expect(slugs).toContain("15-sta-elena");
    expect(slugs).toContain("7-marasbaras");
  });

  it("open their sheet at half, with the grip as a button to the next height", async () => {
    const html = await render("15-sta-elena");
    expect(html).toMatch(
      /<section aria-label="Tacloban City – Sta\. Elena" data-map-sheet="half" style="top:50dvh/,
    );
    expect(html).toContain(
      '<button type="button" aria-label="Show more of the route"',
    );
  });
});

describe("a route with only its route plan (Sta. Elena)", async () => {
  const html = await render("15-sta-elena");

  it("is named like the Routes heading, with no photo card", () => {
    expect(html).toMatch(/<h1 [^>]*>Sta\. Elena<\/h1>/);
    expect(html).toContain(">Tacloban City – Sta. Elena<");
    expect(html).not.toContain("<img");
  });

  it("gives the two route plan facts", () => {
    expect(text(html)).toContain("Length in the route plan17.88 km");
    expect(text(html)).toContain("Vehicle classPUJ Class 2");
  });

  it("lists its 18 streets from Sta. Elena and back, in order", () => {
    const streets = html.slice(html.indexOf('id="route-streets"'));
    expect(streets.match(/<li/g)).toHaveLength(18);
    expect(text(streets)).toContain(
      "From Sta. Elena and back, in the route plan’s order",
    );
    const order = [
      "Sta. Elena",
      "Tacloban City-Babatngon Road",
      "New Bus Terminal",
      "Anibong Road",
    ].map((name) => text(streets).indexOf(name));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("shows no fare, no km and no stops without a matrix", () => {
    expect(html).not.toContain("₱");
    expect(text(html)).not.toMatch(/km \d/);
    expect(html).not.toContain("Approved landmarks in order");
  });

  it("cites the route plan above the map credit", () => {
    expect(html).toMatch(
      />LTFRB route plan for Tacloban City \(PDF\)<span class="sr-only">, opens in a new tab<\/span><\/a><\/p><p class="mt-0\.5 [^"]*">Map:/,
    );
  });
});

describe("a route with its matrix (Marasbaras)", async () => {
  const html = await render("7-marasbaras");

  it("sets its name over its photo, at the card's 20px over 14px", () => {
    expect(html).toMatch(
      /<img [^>]*>[\s\S]*<h1 class="page-title">Marasbaras<\/h1><p class="small">Tacloban City – Marasbaras<\/p>/,
    );
  });

  it("lists its approved landmarks with their km, round the loop", () => {
    expect(html).toContain("Approved landmarks in order");
    // Commuters see the OpenStreetMap name, not the matrix's "NIA".
    const nia = "National Irrigation Administration Regional Office VIII";
    expect(text(html)).toContain(`${nia}km 0`);
    expect(text(html)).toContain(`${nia}km 14`);
  });

  it("drops the route plan's streets: the landmarks take their place", () => {
    expect(html).not.toContain("Streets in order");
    expect(text(html)).toContain("Length in the route plan14.22 km");
  });
});

describe("a route plan route with photos (San Jose-DZR Airport)", async () => {
  const html = await render("10-san-jose-dzr-airport");

  it("sets its name over the side view: wide, with the route's words", () => {
    expect(html).toMatch(
      /<img [^>]*src="\/photos\/routes\/r10-san-jose-dzr-airport-side\.jpg"[\s\S]*<h1 [^>]*>San Jose-DZR Airport<\/h1>/,
    );
  });

  it("still shows no fare and no landmarks, only its streets", () => {
    expect(html).not.toContain("₱");
    expect(html).not.toContain("Approved landmarks in order");
    expect(html).toContain("Streets in order");
  });
});

describe("an unknown route", () => {
  it("answers 404", async () => {
    await expect(render("21-nowhere")).rejects.toThrow();
  });
});
