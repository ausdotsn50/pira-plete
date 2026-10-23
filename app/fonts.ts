import localFont from "next/font/local";

// Atkinson Hyperlegible Next has no peso sign, so ₱ comes from Noto Sans
// Peso, a one-glyph subset of Noto Sans. Both are SIL OFL 1.1 (see fonts/).

export const atkinson = localFont({
  src: "./fonts/AtkinsonHyperlegibleNext-latin-wght.woff2",
  weight: "200 800",
  variable: "--font-atkinson",
  // No automatic Arial fallback face between Atkinson and the peso face: on
  // a device whose Arial has ₱, the ₱ would come from Arial instead.
  adjustFontFallback: false,
});

export const notoSansPeso = localFont({
  src: "./fonts/NotoSansPeso-wght.woff2",
  weight: "100 900",
  variable: "--font-peso",
  adjustFontFallback: false,
  // Only ₱ ever comes from this face.
  declarations: [{ prop: "unicode-range", value: "U+20B1" }],
});
