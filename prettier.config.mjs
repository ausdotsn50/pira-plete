/** @type {import("prettier").Config} */
const config = {
  plugins: ["prettier-plugin-tailwindcss"],
  // Tailwind 4 is configured in CSS, so the plugin reads the theme from here to sort classes.
  tailwindStylesheet: "./app/globals.css",
};

export default config;
