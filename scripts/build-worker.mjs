// Bundles the worker and CLI scripts into plain JS for the Docker image.
import { build } from "esbuild";

await build({
  entryPoints: {
    worker: "worker/index.ts",
    migrate: "scripts/migrate.ts",
    "create-owner": "scripts/create-owner.ts",
  },
  outdir: "dist",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  sourcemap: true,
  // Native/optional deps of pg that are not installed.
  external: ["pg-native"],
  logLevel: "info",
});
