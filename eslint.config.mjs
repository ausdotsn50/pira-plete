import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

// Only lib/data.ts reads data/, through the file system.
const DATA_MESSAGE = "Read route data through routeRepository in lib/data.ts.";
const readingData = {
  paths: ["fs", "node:fs", "fs/promises", "node:fs/promises"].map((name) => ({
    name,
    message: DATA_MESSAGE,
  })),
  patterns: [{ group: ["@/data/*", "**/data/*"], message: DATA_MESSAGE }],
};

// lib/ must run under plain Node, without React or Next.
const FRAMEWORK_MESSAGE = "lib/ is framework-free: no React or Next imports.";
const frameworks = {
  paths: ["react", "react-dom", "next"].map((name) => ({
    name,
    message: FRAMEWORK_MESSAGE,
  })),
  patterns: [
    { group: ["react/*", "react-dom/*", "next/*"], message: FRAMEWORK_MESSAGE },
  ],
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Rules that need type information, so only for files in the TypeScript project.
  {
    files: ["**/*.{ts,tsx,mts}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
    },
  },
  // Fare and distance code must be fully typed: no `any`, written or inferred.
  {
    files: ["lib/**/*.{ts,tsx,mts}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-return": "error",
    },
  },
  // One no-restricted-imports per file: a later block replaces an earlier
  // one instead of adding to it, so each block lists everything it bans.
  {
    files: ["app/**", "components/**"],
    rules: { "no-restricted-imports": ["error", readingData] },
  },
  {
    files: ["lib/**"],
    ignores: ["lib/data.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [...readingData.paths, ...frameworks.paths],
          patterns: [...readingData.patterns, ...frameworks.patterns],
        },
      ],
    },
  },
  {
    files: ["lib/data.ts"],
    rules: { "no-restricted-imports": ["error", frameworks] },
  },
  // Last, so it turns off any formatting rules that would fight Prettier.
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local-only folder, not in git.
    "exclude/**",
    // MapLibre's worker, copied from node_modules (scripts/copy-map-worker.mts).
    "public/map/maplibre-gl-worker.mjs",
  ]),
]);

export default eslintConfig;
