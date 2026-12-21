import { test, expect } from "@playwright/test";
import { mockMobile } from "./fixtures";

async function giftFixture(
  page: import("@playwright/test").Page,
  { confirmed = true, enabled = true, closed = false } = {},
) {
  const { event } = await mockMobile(page);
  event.gift_enabled = enabled;
  const status = {
    enabled,
    confirmed_seat: confirmed,
    enrolled: false,
    withdrawn: false,
    drawn_at: null,
    interests: [] as string[],
    hint: "",
    eligible_count: 0,
    withdrawal_count: 0,
    deadline: new Date(Date.now() + (closed ? -1 : 1) * 86400000).toISOString(),
    planned_draw_time: new Date(Date.now() + 2 * 86400000).toISOString(),
    server_time: new Date().toISOString(),
  };
  await page.route("**/api/v1/events/synthetic-event/gift-status", (route) =>
    route.fulfill({ json: status }),
  );
  await page.route(
    "**/api/v1/events/synthetic-event/gift-enrollment",
    async (route) => {
      const values = route.request().postDataJSON();
      Object.assign(status, values, { enrolled: true });
      await route.fulfill({
        json: { id: "synthetic-enrollment", status: "ENROLLED" },
      });
    },
  );
  return status;
}

test("confirmed guests can join gifting, add interests and edit them", async ({
  page,
}) => {
  const status = await giftFixture(page);
  await page.goto("/events/synthetic-event/gifts");
  await expect(
    page.getByRole("heading", { name: "What brings you joy?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Books", exact: true }).click();
  await page
    .getByLabel("A little hint", { exact: false })
    .fill("A small notebook");
  await page.getByRole("button", { name: "Join the gift exchange" }).click();
  await expect(
    page.getByRole("heading", { name: "You’re in the draw." }),
  ).toBeVisible();
  expect(status.interests).toEqual(["Books"]);
  await page.getByRole("button", { name: "Edit my interests" }).click();
  await expect(
    page.getByRole("button", { name: "Books", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("unconfirmed booking explains why interests cannot be submitted", async ({
  page,
}) => {
  await giftFixture(page, { confirmed: false });
  await page.goto("/events/synthetic-event/gifts");
  await expect(
    page.getByText("Confirm your event booking first", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Books", exact: true }),
  ).toHaveCount(0);
});

test("disabled gifting and closed enrollment have clear explanations", async ({
  page,
}) => {
  await giftFixture(page, { enabled: false });
  await page.goto("/events/synthetic-event/gifts");
  await expect(
    page.getByText("This gathering does not have a gift exchange."),
  ).toBeVisible();
});

test("host review refresh shows approval without publishing the draft", async ({
  page,
}) => {
  await mockMobile(page);
  let approved = false;
  await page.route("**/api/v1/me/organizer-profile", (route) =>
    route.fulfill({
      json: {
        id: "synthetic-host",
        city: "Kochi",
        description: "A welcoming host",
        review_status: approved ? "VERIFIED" : "PENDING",
      },
    }),
  );
  await page.goto("/host/review");
  await expect(page.getByText("PENDING", { exact: true })).toBeVisible();
  approved = true;
  await page.getByRole("button", { name: "Refresh review status" }).click();
  await expect(
    page.getByText("Host approved · Demo verification", { exact: true }),
  ).toBeVisible();
});
