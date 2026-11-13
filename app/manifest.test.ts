import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("the web app manifest", () => {
  const app = manifest();

  it("opens full screen on the home map, as Pira Plete", () => {
    expect(app).toMatchObject({
      name: "Pira Plete",
      short_name: "Pira Plete",
      start_url: "/",
      display: "standalone",
    });
  });

  it("lists the bus icon at 192 and 512 px, each for any shape and maskable", () => {
    expect(app.icons).toEqual(
      [192, 512].flatMap((size) =>
        ["any", "maskable"].map((purpose) => ({
          src: `/app-icons/${size}.png`,
          sizes: `${size}x${size}`,
          type: "image/png",
          purpose,
        })),
      ),
    );
  });
});
