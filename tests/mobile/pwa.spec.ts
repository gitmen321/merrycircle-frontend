import { test, expect } from "@playwright/test";
import { mockMobile } from "./fixtures";

test("production manifest and install icons are valid and the service worker excludes private data", async ({
  page,
  context,
  request,
}) => {
  await mockMobile(page);
  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe("MerryCircle");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/discover");
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.headers()["content-type"]).toContain("image/png");
    const bytes = await response.body();
    const size = Number(icon.sizes.split("x")[0]);
    expect(bytes.readUInt32BE(16)).toBe(size);
    expect(bytes.readUInt32BE(20)).toBe(size);
  }
  await page.goto("/discover");
  await expect
    .poll(() =>
      page.evaluate(
        async () => !!(await navigator.serviceWorker.getRegistration())?.active,
      ),
    )
    .toBeTruthy();
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBeTruthy();
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "My profile" })).toBeVisible();
  const cachedUrls = await page.evaluate(async () => {
    const names = await caches.keys();
    return (
      await Promise.all(
        names.map(async (name) =>
          (await (await caches.open(name)).keys()).map((r) => r.url),
        ),
      )
    ).flat();
  });
  expect(cachedUrls.some((url) => url.includes("/offline.html"))).toBeTruthy();
  expect(
    cachedUrls.every(
      (url) =>
        !/\/(api|admin|profile|invitations|bookings)(\/|\?|$)/.test(
          new URL(url).pathname,
        ),
    ),
  ).toBeTruthy();
  await context.setOffline(true);
  await page.goto("/bookings");
  await expect(
    page.getByRole("heading", { name: "Your circle will be here." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "My plans." })).toBeVisible();
});
