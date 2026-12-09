// Copies MapLibre's background file (its "worker") into public/, so the website can serve it.
// MapLibre 6 looks for this file next to its own code, which the bundler doesn't copy.
// Runs before `npm run dev` and `npm run build`; the copy is not committed (.gitignore).
// src/components/public-map.tsx points MapLibre at /maplibre-gl-worker.mjs.

import { copyFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
copyFileSync(
  join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs"),
  join(root, "public", "maplibre-gl-worker.mjs"),
);
