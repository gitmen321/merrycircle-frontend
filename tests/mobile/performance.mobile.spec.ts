import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { gathering, mockMobile } from "./fixtures";

async function manualLoading(page: Page) {
  await page.addInitScript(() =>
    Object.defineProperty(window, "IntersectionObserver", { value: undefined }),
  );
}
async function longFeed(page: Page, options: { failNext?: boolean } = {}) {
  await mockMobile(page);
  const state = {
    requests: [] as string[],
    active: 0,
    peak: 0,
    firstFailed: false,
    failRefresh: false,
  };
  await page.route("**/api/v1/events?**", async (route) => {
    const url = new URL(route.request().url());
    const cursor = url.searchParams.get("cursor") || "0";
    state.requests.push(cursor);
    state.active++;
    state.peak = Math.max(state.peak, state.active);
    await new Promise((resolve) => setTimeout(resolve, 180));
    state.active--;
    if (
      (options.failNext && cursor === "20" && !state.firstFailed) ||
      state.failRefresh
    ) {
      state.firstFailed = true;
      return route.fulfill({
        status: 503,
        json: {
          error: { code: "UNAVAILABLE", message: "Please try again shortly." },
        },
      });
    }
    const start = Number(cursor);
    await route.fulfill({
      json: {
        items: Array.from({ length: 20 }, (_, index) => ({
          ...gathering(),
          id: `synthetic-event-${start + index}`,
          title: `Circle ${start + index}`,
        })),
        has_more: start < 40,
        next_cursor: start < 40 ? String(start + 20) : null,
        page_size: 20,
      },
    });
  });
  await page.route("**/api/v1/events/synthetic-event-*", (route) =>
    route.fulfill({
      json: {
        ...gathering(),
        id: new URL(route.request().url()).pathname.split("/").at(-1),
      },
    }),
  );
  return state;
}

test("public shell and skeleton arrive before data; failed initial loading can retry", async ({
  page,
}) => {
  const { state } = await mockMobile(page, { slow: 700, fail: true });
  await page.goto("/discover");
  await expect(
    page.getByRole("heading", { name: "Find your next gathering" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await expect(page.locator(".discovery-skeleton")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Please try again");
  state.fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".event-card")).toHaveCount(1);
  await expect(page.locator(".event-card img")).toHaveAttribute(
    "fetchpriority",
    "high",
  );
});

test("scroll fetches one cursor page at a time and next-page failure keeps existing cards", async ({
  page,
}) => {
  const state = await longFeed(page, { failNext: true });
  await page.goto("/discover");
  await expect(
    page.getByText("20 gatherings loaded.", { exact: true }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await page.locator(".event-card").count()).toBe(20);
  expect(state.requests).toEqual(["0", "20"]);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByText("40 gatherings loaded.", { exact: true }),
  ).toBeVisible();
  expect(state.peak).toBe(1);
  expect(state.requests).toEqual(["0", "20", "20"]);
});

test("virtual rows stay bounded, fit mobile and desktop, and restore the feed on Back", async ({
  page,
}) => {
  await manualLoading(page);
  const state = await longFeed(page);
  await page.goto("/discover");
  for (const count of [40, 60]) {
    await page.getByRole("button", { name: "Load more gatherings" }).click();
    await expect(
      page.getByText(new RegExp(`^${count} gatherings loaded`)),
    ).toBeVisible();
  }
  await expect(page.locator(".virtual-event-feed")).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 4000));
    await expect
      .poll(() => page.locator(".event-card").count())
      .toBeGreaterThan(0);
    expect(await page.locator(".event-card").count()).toBeLessThan(30);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 5000));
  await expect
    .poll(() => page.locator(".event-card").count())
    .toBeGreaterThan(0);
  await page.waitForTimeout(250);
  const target = await page.locator(".event-card a").evaluateAll((links) =>
    links
      .find((link) => {
        const box = link.getBoundingClientRect();
        return box.top >= 0 && box.top < innerHeight - 100;
      })
      ?.getAttribute("href"),
  );
  expect(target).toBeTruthy();
  const before = await page.evaluate(() => window.scrollY);
  await page.locator(`.event-card a[href="${target}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${target}$`));
  await page.goBack();
  await expect(page.locator(".virtual-event-feed")).toBeVisible();
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - before),
    )
    .toBeLessThan(150);
  expect(state.requests).toEqual(["0", "20", "40"]);
});

test("refresh preserves cards on failure, resets a successful chain, and filters have independent results", async ({
  page,
}) => {
  await manualLoading(page);
  const state = await longFeed(page);
  await page.goto("/discover?city=Kochi");
  await page.getByRole("button", { name: "Load more gatherings" }).click();
  await expect(
    page.getByText("40 gatherings loaded.", { exact: true }),
  ).toBeVisible();
  state.failRefresh = true;
  await page.getByRole("button", { name: "Refresh gatherings" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByText("40 gatherings loaded.", { exact: true }),
  ).toBeVisible();
  state.failRefresh = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByText("20 gatherings loaded.", { exact: true }),
  ).toBeVisible();
  expect(state.requests).toEqual(["0", "20", "0", "0"]);
  await page.getByRole("button", { name: "Coffee", exact: true }).click();
  await expect(page).toHaveURL(/theme=coffee/);
  await expect(
    page.getByText("20 gatherings loaded.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("browser worker shrinks a large photo before the existing direct upload", async ({
  page,
}) => {
  await mockMobile(page);
  let uploadedBytes = 0;
  await page.route("**/api/v1/media/covers/**", (route) => {
    if (route.request().url().endsWith("upload-intents"))
      return route.fulfill({
        status: 201,
        json: {
          asset_id: "synthetic-upload",
          upload_url: "https://api.cloudinary.com/upload",
          parameters: { signature: "fixture" },
          max_bytes: 8388608,
          allowed_formats: ["jpeg", "png", "webp"],
          expires_at: new Date(Date.now() + 60000).toISOString(),
        },
      });
    return route.fulfill({
      json: {
        asset_id: "synthetic-upload",
        cover_url: "https://res.cloudinary.com/test.jpg",
        cover_srcset: "",
        width: 2048,
        height: 1024,
      },
    });
  });
  await page.route("https://api.cloudinary.com/upload", (route) => {
    uploadedBytes = route.request().postDataBuffer()!.length;
    return route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: {},
    });
  });
  await page.goto("/host/events/synthetic-event/edit/essentials");
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 3200;
    canvas.height = 1600;
    const context = canvas.getContext("2d")!;
    const gradient = context.createLinearGradient(0, 0, 3200, 1600);
    gradient.addColorStop(0, "#103e33");
    gradient.addColorStop(1, "#ffe098");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 3200, 1600);
    for (let x = 0; x < 3200; x += 13) {
      context.fillStyle = x % 2 ? "#fff" : "#be283e";
      context.fillRect(x, 400, 4, 600);
    }
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.98),
    );
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page
    .getByLabel("Add a cover from your device", { exact: false })
    .setInputFiles({
      name: "camera.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(bytes),
    });
  await expect(page.getByText(/smaller for upload/)).toBeVisible();
  await expect
    .poll(() =>
      page
        .getByAltText("Cover crop preview")
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBe(2048);
  await page.getByRole("button", { name: "Upload this photo" }).click();
  await expect(
    page.getByText("Photo uploaded.", { exact: false }),
  ).toBeVisible();
  expect(uploadedBytes).toBeLessThan(bytes.length);
});

test("canvas fallback works without Worker, OffscreenCanvas or bitmap decoding", async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const name of ["Worker", "OffscreenCanvas", "createImageBitmap"])
      Object.defineProperty(window, name, { value: undefined });
  });
  await mockMobile(page);
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await page
    .getByLabel("Add a cover from your device", { exact: false })
    .setInputFiles("packages/ui/assets/images/photo0.jpg");
  await expect(
    page.getByRole("button", { name: "Upload this photo" }),
  ).toBeEnabled();
  await expect(page.getByAltText("Cover crop preview")).toHaveAttribute(
    "src",
    /^blob:/,
  );
});

test("preparation cancellation leaves the existing cover and wizard usable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      postMessage() {
        /* Simulate a slow decoder. */
      }
    };
  });
  await mockMobile(page);
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await page
    .getByLabel("Add a cover from your device", { exact: false })
    .setInputFiles("packages/ui/assets/images/photo0.jpg");
  await page.getByRole("button", { name: "Cancel preparation" }).click();
  await expect(
    page.getByText("Photo preparation cancelled.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue", exact: false }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Choose curated cover 3" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("expired next cursor can restart without discarding already loaded cards on failure", async ({
  page,
}) => {
  await manualLoading(page);
  await mockMobile(page);
  let firstRequests = 0;
  await page.route("**/api/v1/events?**", (route) => {
    if (new URL(route.request().url()).searchParams.has("cursor"))
      return route.fulfill({
        status: 422,
        json: {
          error: {
            code: "INVALID_CURSOR",
            message: "Return to the first page.",
          },
        },
      });
    firstRequests++;
    return route.fulfill({
      json: {
        items: [gathering()],
        has_more: true,
        next_cursor: "expired",
        page_size: 20,
      },
    });
  });
  await page.goto("/discover");
  await page.getByRole("button", { name: "Load more gatherings" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Return to the first page",
  );
  await expect(page.locator(".event-card")).toHaveCount(1);
  await page.getByRole("button", { name: "First results" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(firstRequests).toBe(2);
});

test("changing filters during refresh cannot publish the old response or error", async ({
  page,
}) => {
  await manualLoading(page);
  await mockMobile(page);
  let oldRequests = 0;
  await page.route("**/api/v1/events?**", async (route) => {
    const coffee =
      new URL(route.request().url()).searchParams.get("theme") === "coffee";
    if (!coffee && ++oldRequests > 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route
        .fulfill({
          status: 503,
          json: {
            error: { code: "UNAVAILABLE", message: "Old filter failed" },
          },
        })
        .catch(() => {});
      return;
    }
    return route.fulfill({
      json: {
        items: [
          {
            ...gathering(),
            title: coffee ? "Coffee filter circle" : "Original circle",
          },
        ],
        has_more: false,
        next_cursor: null,
        page_size: 20,
      },
    });
  });
  await page.goto("/discover");
  await expect(
    page.getByText("Original circle", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Refresh gatherings" }).click();
  await page.getByRole("button", { name: "Coffee", exact: true }).click();
  await expect(
    page.getByText("Coffee filter circle", { exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Original circle", { exact: true })).toHaveCount(
    0,
  );
});

test("date filter restores the device-local calendar date", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockMobile(page);
  await page.goto("/discover?date_from=2030-12-19T18%3A30%3A00.000Z");
  await page.getByRole("button", { name: "All filters" }).click();
  const expected = await page.evaluate(() => {
    const date = new Date("2030-12-19T18:30:00.000Z");
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  });
  await expect(page.getByLabel("From date")).toHaveValue(expected);
});
