// Local rehearsal of the committed Vercel routing; not a live cloud deployment test.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { chromium } from "@playwright/test";

const root = resolve("dist/site");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".ttf": "font/ttf",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://127.0.0.1:5189").pathname;
    if (path.startsWith("/api/")) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value && !["host", "connection"].includes(key))
          headers.set(key, String(value));
      }
      const upstream = await fetch(`http://127.0.0.1:8000${req.url}`, {
        headers,
        redirect: "manual",
      });
      res.statusCode = upstream.status;
      for (const key of ["content-type", "cache-control", "x-request-id"]) {
        if (upstream.headers.has(key))
          res.setHeader(key, upstream.headers.get(key));
      }
      const cookies = upstream.headers.getSetCookie();
      if (cookies.length) res.setHeader("Set-Cookie", cookies);
      res.end(Buffer.from(await upstream.arrayBuffer()));
      return;
    }
    let file = resolve(root, `.${decodeURIComponent(path)}`);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (!existsSync(file) || !statSync(file).isFile())
      file = resolve(
        root,
        path.startsWith("/admin") ? "admin/index.html" : "index.html",
      );
    res.setHeader(
      "Content-Type",
      types[extname(file)] || "application/octet-stream",
    );
    res.end(readFileSync(file));
  } catch {
    res.writeHead(502).end("Backend unavailable in local hosting rehearsal");
  }
});
await new Promise((done) => server.listen(5189, "127.0.0.1", done));
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const failures = [];
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("response", (r) => {
    if (
      /\.(js|css|ttf)$/.test(new URL(r.url()).pathname) &&
      (r.status() !== 200 || r.headers()["content-type"]?.includes("text/html"))
    )
      failures.push("Asset routing failed");
  });
  for (const path of ["/", "/discover", "/login", "/admin/login"]) {
    await page.goto(`http://127.0.0.1:5189${path}`);
    await page.locator("h1").first().waitFor();
    await page.reload();
    await page.locator("h1").first().waitFor();
  }
  const cookies = await context.cookies(
    "http://127.0.0.1:5189/api/v1/auth/session",
  );
  if (
    !cookies.some((c) => c.name === "mc_web" && c.httpOnly) ||
    !cookies.some((c) => c.name === "mc_admin" && c.httpOnly)
  )
    failures.push("Separate HttpOnly cookies did not survive the API proxy");
  const denied = await page.request.get(
    "http://127.0.0.1:5189/api/v1/admin/statistics",
    { headers: { "X-MerryCircle-App": "admin" } },
  );
  if (denied.status() !== 401)
    failures.push("Anonymous admin request was not denied");
  if (failures.length) throw new Error(failures.join("; "));
  console.log(
    "PASS: packaged web/admin deep links, refresh, static assets, proxied separate HttpOnly cookies, anonymous admin denial. Live Vercel verification remains required.",
  );
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}
