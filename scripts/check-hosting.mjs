// Verify the selected Vercel artifact and its app boundary without deploying.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(".vercel/output");
const config = JSON.parse(readFileSync(resolve(root, "config.json"), "utf8"));
assert.equal(config.version, 3);
const admin = config.routes.some((r) => r.src === "/api/v1/admin/(.*)");
const route = (path) =>
  config.routes.find(
    (r) => r.src && !r.continue && new RegExp(`^${r.src}$`).test(path),
  );
assert.equal(route("/admin").status, 404);
assert.equal(route("/admin/login").status, 404);
if (admin) {
  assert.equal(route("/api/v1/auth/login").status, 404);
  assert.equal(route("/api/v1/me").status, 404);
  assert.match(route("/api/v1/admin/auth/login").dest, /^https:\/\//);
  assert.equal(existsSync(resolve(root, "static/sw.js")), false);
  const scripts = readdirSync(resolve(root, "static/assets")).filter((file) =>
    file.endsWith(".js"),
  );
  assert(
    scripts.every(
      (file) =>
        !readFileSync(resolve(root, "static/assets", file), "utf8").includes(
          "accounts.google.com/gsi/client",
        ),
    ),
    "Admin bundle must not contain Google sign-in",
  );
  assert.match(
    readFileSync(resolve(root, "static/index.html"), "utf8"),
    /Administration/,
  );
} else {
  assert.equal(route("/api/v1/admin/auth/session").status, 404);
  assert.equal(route("/api/v1/admin/events").status, 404);
  assert.match(route("/api/v1/auth/login").dest, /^https:\/\//);
  assert.equal(existsSync(resolve(root, "static/admin")), false);
  const js = readdirSync(resolve(root, "static/assets")).filter((f) =>
    f.endsWith(".js"),
  );
  assert(
    js.every(
      (f) =>
        !readFileSync(resolve(root, "static/assets", f), "utf8").includes(
          "Platform administration",
        ),
    ),
  );
  for (const fragment of [
    "/admin/auth/login",
    "Authenticator code",
    "Admin sign in",
  ])
    assert(
      js.every(
        (f) =>
          !readFileSync(resolve(root, "static/assets", f), "utf8").includes(
            fragment,
          ),
      ),
      `Public bundle contains admin UI: ${fragment}`,
    );
}
console.log(
  `PASS: ${admin ? "admin" : "web"} artifact isolates routes, API forwarding and static assets. Live Vercel smoke tests remain required.`,
);
