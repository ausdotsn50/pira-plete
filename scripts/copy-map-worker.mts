// Copies MapLibre's worker into public/map/, where the map loads it from
// (setWorkerUrl in components/MapCanvas.tsx). Left alone, MapLibre looks for
// the worker beside its own file, which after bundling is Next's chunks
// folder, where the worker isn't.
//
// Runs after every install (the postinstall script), so the copy always
// matches the installed maplibre-gl. .gitignore keeps it out of git.
import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const worker = fileURLToPath(
  import.meta.resolve("maplibre-gl/dist/maplibre-gl-worker.mjs"),
);
mkdirSync("public/map", { recursive: true });
copyFileSync(worker, "public/map/maplibre-gl-worker.mjs");
