// Produce one Vercel Build Output API artifact per project. Never combine apps.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const app = process.env.MERRYCIRCLE_APP || "web";
if (!["web", "admin"].includes(app))
  throw new Error("MERRYCIRCLE_APP must be web or admin");
const value = process.env.MERRYCIRCLE_API_ORIGIN;
const upstream = value ? new URL(value) : null;
if (!upstream || upstream.protocol !== "https:" || upstream.origin !== value)
  throw new Error(
    "Set MERRYCIRCLE_API_ORIGIN to the exact HTTPS Render origin without a path or trailing slash.",
  );
const source = new URL(`dist/${app}/`, root);
if (!existsSync(new URL("index.html", source)))
  throw new Error(`Build ${app} first`);
const output = new URL(".vercel/output/", root);
// Fixed generated output only; no caller-controlled path or source deletion.
rmSync(output, { recursive: true, force: true });
mkdirSync(new URL("static/", output), { recursive: true });
cpSync(source, new URL("static/", output), { recursive: true });
if (app === "admin") {
  for (const name of ["sw.js", "manifest.webmanifest", "offline.html"])
    rmSync(new URL(`static/${name}`, output), { force: true });
}
writeFileSync(
  new URL("static/404.html", output),
  "<!doctype html><html lang='en'><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>Not found · MerryCircle</title><h1>Page not found</h1></html>",
);
const headers = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy":
    app === "admin" ? "no-referrer" : "strict-origin-when-cross-origin",
  ...(app === "web"
    ? { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" }
    : {}),
  "X-Frame-Options": "DENY",
  "Content-Security-Policy":
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  ...(app === "admin"
    ? {
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "private, no-store",
      }
    : {}),
};
const deny = (src) => ({ src, dest: "/404.html", status: 404 });
const routes = [
  { src: "/(.*)", headers, continue: true },
  {
    src: "/api/(.*)",
    headers: { "Cache-Control": "private, no-store" },
    continue: true,
  },
  ...(app === "web"
    ? [
        deny("/admin(?:/.*)?"),
        deny("/api/v1/admin(?:/.*)?"),
        { src: "/api/(.*)", dest: `${upstream.origin}/api/$1` },
        {
          src: "/sw.js",
          headers: {
            "Cache-Control": "no-cache",
            "Service-Worker-Allowed": "/",
          },
          continue: true,
        },
        {
          src: "/manifest.webmanifest",
          headers: {
            "Content-Type": "application/manifest+json",
            "Cache-Control": "no-cache",
          },
          continue: true,
        },
      ]
    : [
        {
          src: "/api/v1/admin/(.*)",
          dest: `${upstream.origin}/api/v1/admin/$1`,
        },
        deny("/api(?:/.*)?"),
        deny("/admin(?:/.*)?"),
        deny("/(?:sw.js|manifest.webmanifest|offline.html)"),
      ]),
  { handle: "filesystem" },
  { src: "/(.*)", dest: "/index.html" },
];
writeFileSync(
  new URL("config.json", output),
  JSON.stringify({ version: 3, routes }, null, 2),
);
console.log(`Packaged ${app} only: ${fileURLToPath(output)}`);
