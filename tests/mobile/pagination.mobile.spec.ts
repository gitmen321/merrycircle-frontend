import { test, expect } from "@playwright/test";
import { gathering, mockMobile } from "./fixtures";

test("discovery appends cursor pages, restores Back, resets filters and recovers expired links", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "IntersectionObserver", { value: undefined });
  });
  await mockMobile(page);
  const requests: URL[] = [];
  await page.route("**/api/v1/events?**", async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    if (url.searchParams.get("cursor") === "expired")
      return route.fulfill({
        status: 422,
        json: {
          error: {
            code: "INVALID_CURSOR",
            message: "Return to the first page.",
          },
        },
      });
    const second = Boolean(url.searchParams.get("cursor"));
    return route.fulfill({
      json: {
        items: [
          {
            ...gathering(),
            id: second ? "second-event" : "synthetic-event",
            title: second ? "Second circle" : "First circle",
          },
        ],
        has_more: !second,
        next_cursor: second ? null : "synthetic-next",
        page_size: 20,
      },
    });
  });
  await page.goto("/discover");
  await expect(page.getByText("First circle", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Load more gatherings" }).click();
  await expect(page.getByText("Second circle", { exact: true })).toBeVisible();
  await expect(page.getByText("First circle", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Load more gatherings" }),
  ).toHaveCount(0);
  await page.locator('.event-card a[href="/events/synthetic-event"]').click();
  await expect(page).toHaveURL(/\/events\/synthetic-event$/);
  await page.goBack();
  await expect(page.getByText("Second circle", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Christmas", exact: true }).click();
  await expect(page.getByText("Second circle", { exact: true })).toHaveCount(0);
  expect(
    requests.every(
      (url) =>
        url.searchParams.get("pagination") === "cursor" &&
        !url.searchParams.has("page"),
    ),
  ).toBe(true);
  await page.goto("/discover?cursor=expired");
  await expect(page.getByRole("alert")).toContainText(
    "Return to the first page",
  );
  await page
    .getByRole("button", { name: "First results", exact: true })
    .click();
  await expect(page.getByText("First circle", { exact: true })).toBeVisible();
});

test("hosting, plans and inbox can reach older results on a narrow phone", async ({
  page,
}) => {
  await mockMobile(page);
  await page.setViewportSize({ width: 320, height: 844 });
  for (const [apiPath, routePath] of [
    ["/host/events", "/host"],
    ["/me/bookings", "/bookings"],
    ["/notifications", "/notifications"],
  ]) {
    await page.route(`**/api/v1${apiPath}?**`, async (route) => {
      const url = new URL(route.request().url());
      const second = Boolean(url.searchParams.get("cursor"));
      const title = second ? "Older circle" : "Recent circle";
      const event = { ...gathering(), title };
      const row =
        apiPath === "/host/events"
          ? event
          : apiPath === "/me/bookings"
            ? { id: "synthetic-booking", state: "CONFIRMED", event }
            : {
                id: "synthetic-notice",
                message: title,
                created_at: new Date().toISOString(),
                href: "/bookings",
                read: false,
              };
      return route.fulfill({
        json: {
          items: [row],
          has_more: !second,
          next_cursor: second ? null : "synthetic-next",
          page_size: 20,
        },
      });
    });
    await page.goto(routePath);
    await expect(
      page.getByText("Recent circle", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Older circle", { exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    await expect(
      page.getByText("Recent circle", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
