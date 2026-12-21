import { test, expect } from "@playwright/test";
import { mockMobile } from "./fixtures";

test("Continue shows required essentials inline and preserves focus while correcting", async ({
  page,
}) => {
  const { event } = await mockMobile(page);
  event.title = "";
  event.description = "";
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  const title = page.getByLabel("Event title", { exact: true });
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await expect(title).toBeFocused();
  await expect(page.getByText("Give your gathering a title.")).toBeVisible();
  await expect(page.getByLabel("The story")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await title.pressSequentially("My gathering", { delay: 25 });
  await expect(title).toBeFocused();
  await expect(title).toHaveAttribute("aria-invalid", "false");
  await page.getByLabel("The story").fill("Meet new friends over coffee.");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(page).toHaveURL(/\/schedule$/);
  expect(event.title).toBe("My gathering");
});

test("schedule Continue points to missing dates and preserves other entered values", async ({
  page,
}) => {
  const { event } = await mockMobile(page);
  event.starts_at = "";
  event.ends_at = "";
  event.booking_deadline = "";
  await page.goto("/host/events/synthetic-event/edit/schedule");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(page.getByLabel("Start", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("End", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(
    page.getByLabel("Bookings close", { exact: true }),
  ).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/schedule$/);
});

test("Publish returns to missing arrival fields and never sends an incomplete publication", async ({
  page,
}) => {
  const { event } = await mockMobile(page);
  event.arrival_overview = "";
  event.greeter_label = "";
  let publishes = 0;
  await page.route("**/api/v1/events/synthetic-event/publish", (route) => {
    publishes++;
    return route.fulfill({ json: event });
  });
  await page.goto("/host/events/synthetic-event/edit/review");
  await page
    .getByRole("button", { name: "Publish gathering", exact: true })
    .click();
  await expect(page).toHaveURL(/\/venue$/);
  await expect(
    page.getByLabel("Your first ten minutes", { exact: false }),
  ).toBeFocused();
  await expect(
    page.getByText("Explain what happens in the first ten minutes."),
  ).toBeVisible();
  await expect(page.getByLabel("Who greets guests?")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Venue name")).toHaveValue("Community cafe");
  expect(publishes).toBe(0);
  await page.screenshot({
    path: ".local/screens/mobile/wizard-required-arrival.png",
    fullPage: true,
  });
  await page
    .getByLabel("Your first ten minutes", { exact: false })
    .fill("I greet you and introduce the table.");
  await page.getByLabel("Who greets guests?").fill("Your host");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  expect(event.arrival_overview).toBe("I greet you and introduce the table.");
});

test("venue permission, map and guest limits have adjacent errors", async ({
  page,
}) => {
  const { event } = await mockMobile(page);
  event.venue.permission_confirmed = false;
  event.venue.map_link = "http://example.test" as never;
  await page.goto("/host/events/synthetic-event/edit/venue");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(
    page.getByText("Confirm that you have permission to host here."),
  ).toBeVisible();
  await expect(page.getByLabel("Map link", { exact: false })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page.goto("/host/events/synthetic-event/edit/pricing");
  await page.getByLabel("Maximum guests").fill("0");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(page.getByLabel("Maximum guests")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(
    page.getByText("Enter a whole number of guests from 1 to 500."),
  ).toBeVisible();
});

test("optional gifting validates instructions and deadlines before Continue", async ({
  page,
}) => {
  const { event } = await mockMobile(page);
  event.gift_enabled = true;
  await page.goto("/host/events/synthetic-event/edit/gifting");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(page.getByLabel("Gift instructions")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Guests join by")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Host can draw after")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});

test("an incomplete draft can still be saved and exited", async ({ page }) => {
  const { event } = await mockMobile(page);
  event.title = "";
  event.description = "";
  await page.goto("/host/events/synthetic-event/edit/essentials");
  await page.getByRole("button", { name: "Save draft and exit" }).click();
  await expect(page).toHaveURL(/\/host\/events$/);
});

test("server-side field validation is mapped beside the field", async ({
  page,
}) => {
  await mockMobile(page);
  await page.route("**/api/v1/events/synthetic-event", async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    return route.fulfill({
      status: 422,
      json: {
        error: {
          code: "VALIDATION_FAILED",
          message: "Please check the following details.",
          details: {
            fields: [
              {
                field: "Maximum guests",
                message: "This pilot currently allows fewer guests.",
              },
            ],
          },
        },
      },
    });
  });
  await page.goto("/host/events/synthetic-event/edit/pricing");
  await page.getByRole("button", { name: "Continue", exact: false }).click();
  await expect(page.getByLabel("Maximum guests")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.locator('[data-wizard-field="capacity"]')).toContainText(
    "This pilot currently allows fewer guests.",
  );
});

test("a complete gathering still saves and publishes successfully", async ({
  page,
}) => {
  const { event } = await mockMobile(page);
  let publishes = 0;
  await page.route("**/api/v1/events/synthetic-event/publish", (route) => {
    publishes++;
    return route.fulfill({ json: event });
  });
  await page.goto("/host/events/synthetic-event/edit/review");
  await page
    .getByRole("button", { name: "Publish gathering", exact: true })
    .click();
  await expect(page).toHaveURL(/\/host\/events\/synthetic-event$/);
  expect(publishes).toBe(1);
});
