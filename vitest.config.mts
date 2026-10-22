import { defineConfig } from "vitest/config";

export default defineConfig({
  // Resolve the "@/..." alias from tsconfig.json, so tests import the same way the app does.
  resolve: { tsconfigPaths: true },
});
