import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const site = new URL("dist/site/", root);
if (process.env.VERCEL) {
  const value = process.env.MERRYCIRCLE_API_ORIGIN;
  const origin = value ? new URL(value) : null;
  if (!origin || origin.protocol !== "https:" || origin.origin !== value) {
    throw new Error(
      "Set MERRYCIRCLE_API_ORIGIN to the exact HTTPS Render origin, without a path or trailing slash.",
    );
  }
}
for (const app of ["web", "admin"]) {
  if (!existsSync(new URL(`dist/${app}/index.html`, root))) {
    throw new Error(`Build ${app} before packaging.`);
  }
}
// Only this fixed generated directory inside frontend/dist is replaced.
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
cpSync(new URL("dist/web/", root), site, { recursive: true });
cpSync(new URL("dist/admin/", root), new URL("admin/", site), {
  recursive: true,
});
console.log(`Packaged web / and admin /admin/ in ${fileURLToPath(site)}`);
