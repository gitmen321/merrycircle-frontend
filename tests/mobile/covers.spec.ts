import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { mockMobile } from "./fixtures";

const id = "cddf9319-5cb8-48cb-8e6a-7c1824e0589a";
async function media(
  page: Page,
  options: { fail?: boolean; slow?: boolean } = {},
) {
  const state = {
    intents: 0,
    uploads: 0,
    checks: 0,
    keys: [] as string[],
    retry: false,
  };
  await page.route("**/api/v1/media/covers/**", async (route) => {
    const isIntent = route.request().url().endsWith("/upload-intents");
    if (isIntent) {
      state.intents++;
      state.keys.push(route.request().headers()["idempotency-key"]);
      return route.fulfill({
        status: 201,
        json: {
          asset_id: id,
          upload_url: "https://api.cloudinary.com/v1_1/dsupae09p/image/upload",
          parameters: {
            signature: "synthetic-signature",
            public_id: "synthetic-upload",
          },
          expires_at: new Date(Date.now() + 3600000).toISOString(),
          max_bytes: 8388608,
          allowed_formats: ["jpg", "jpeg", "png", "webp"],
        },
      });
    }
    state.checks++;
    if (options.fail && !state.retry)
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: "COVER_VERIFY_FAILED",
            message:
              "We could not verify that photo. Retry after the upload finishes.",
          },
        },
      });
    return route.fulfill({
      json: {
        asset_id: id,
        cover_url:
          "https://res.cloudinary.com/dsupae09p/image/upload/v1/synthetic-upload.jpg",
        cover_srcset: "",
        width: 768,
        height: 512,
        cover_is_illustration: false,
      },
    });
  });
  await page.route("https://api.cloudinary.com/**", async (route) => {
    state.uploads++;
    if (options.slow) await new Promise((resolve) => setTimeout(resolve, 1200));
    await route
      .fulfill({
        status: options.fail ? 503 : 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { public_id: "synthetic-upload" },
      })
      .catch(() => {});
  });
  return state;
}

test("device cover upload persists through wizard navigation and reload", async ({
  page,
}) => {
  await mockMobile(page);
  const state = await media(page);
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await expect(
    page.getByRole("button", { name: "Use my uploaded photo" }),
  ).toHaveCount(0);
  await page
    .getByLabel("Add a cover from your device", { exact: false })
    .setInputFiles("packages/ui/assets/images/photo0.jpg");
  await expect(page.getByAltText("Cover crop preview")).toHaveAttribute(
    "src",
    /^blob:/,
  );
  await page.getByRole("button", { name: "Upload this photo" }).click();
  await expect(
    page.getByText("Photo uploaded.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Use my uploaded photo" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Cover focal point · horizontal").focus();
  for (let step = 0; step < 5; step++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(page).toHaveURL(/\/edit\/schedule$/);
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await expect(
    page.getByRole("button", { name: "Use my uploaded photo" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Cover focal point · horizontal")).toHaveValue(
    "0.75",
  );
  await expect(page.getByAltText("Cover crop preview")).toHaveAttribute(
    "src",
    /synthetic-upload/,
  );
  await page.getByRole("button", { name: "Choose curated cover 1" }).click();
  await page.getByRole("button", { name: "Use my uploaded photo" }).click();
  await expect(
    page.getByRole("button", { name: "Use my uploaded photo" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(state.intents).toBe(1);
  expect(state.uploads).toBe(1);
  expect(state.keys[0]).toBeTruthy();
});

test("invalid device files are rejected before upload authorization", async ({
  page,
}) => {
  await mockMobile(page);
  const state = await media(page);
  await page.goto("/host/events/synthetic-event/edit/essentials");
  const picker = page.getByLabel("Add a cover from your device", {
    exact: false,
  });
  await picker.setInputFiles({
    name: "photo.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("synthetic"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "Convert HEIC photos to JPEG",
  );
  await picker.setInputFiles({
    name: "large.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.alloc(9 * 1024 * 1024),
  });
  await expect(page.getByRole("alert")).toContainText("up to 8 MB");
  const png = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png);
  png.write("IHDR", 12);
  png.writeUInt32BE(6000, 16);
  png.writeUInt32BE(6000, 20);
  await picker.setInputFiles({
    name: "huge-dimensions.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.getByRole("alert")).toContainText("25 megapixels");
  expect(state.intents).toBe(0);
  expect(state.uploads).toBe(0);
});

test("retry checks the existing upload and retains the previous cover until verified", async ({
  page,
}) => {
  await mockMobile(page);
  const state = await media(page, { fail: true });
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await page
    .getByLabel("Add a cover from your device", { exact: false })
    .setInputFiles("packages/ui/assets/images/photo0.jpg");
  await page.getByRole("button", { name: "Upload this photo" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Choose curated cover 3" }),
  ).toHaveAttribute("aria-pressed", "true");
  state.retry = true;
  await page.getByRole("button", { name: "Retry photo upload" }).click();
  await expect(
    page.getByRole("button", { name: "Use my uploaded photo" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(state.intents).toBe(1);
  expect(state.uploads).toBe(1);
});

test("cancelling an upload preserves the selected cover and releases wizard controls", async ({
  page,
}) => {
  await mockMobile(page);
  await media(page, { slow: true });
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await page
    .getByLabel("Add a cover from your device", { exact: false })
    .setInputFiles("packages/ui/assets/images/photo0.jpg");
  await page.getByRole("button", { name: "Upload this photo" }).click();
  await expect(
    page.getByRole("button", { name: "Continue", exact: false }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancel upload" }).click();
  await expect(
    page.getByText("Upload cancelled.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue", exact: false }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Choose curated cover 3" }),
  ).toHaveAttribute("aria-pressed", "true");
});
