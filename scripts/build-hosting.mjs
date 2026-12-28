import { execFileSync } from "node:child_process";

const app = process.env.MERRYCIRCLE_APP || "web";
if (!["web", "admin"].includes(app))
  throw new Error("MERRYCIRCLE_APP must be web or admin");
execFileSync(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "build",
    "--config",
    app === "admin" ? "vite.admin.config.ts" : "vite.config.ts",
  ],
  { stdio: "inherit" },
);
execFileSync(process.execPath, ["scripts/package-isolated-hosting.mjs"], {
  stdio: "inherit",
});
