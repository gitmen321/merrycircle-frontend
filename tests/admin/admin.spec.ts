import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { mockAdmin } from "./fixtures";

test.beforeAll(() => mkdirSync(".local/screens/admin", { recursive: true }));

test("admin sign-in reflows from phone to large desktop without a sidebar-sized form", async ({
  page,
}) => {
  await mockAdmin(page, { signedIn: false });
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin/login");
    await expect(
      page.getByRole("heading", { name: "Admin sign in" }),
    ).toBeVisible();
    const field = await page.getByLabel("Email address").boundingBox();
    expect(field!.width).toBeGreaterThan(width >= 768 ? 380 : 200);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    if (width === 1440 || width === 390) {
      mkdirSync(".local/screens/admin", { recursive: true });
      await page.screenshot({
        path: `.local/screens/admin/login-${width}.png`,
        fullPage: true,
      });
    }
  }
});

test("admin recovery uses a full-width form, keeps errors readable and returns to sign-in", async ({
  page,
}) => {
  await mockAdmin(page, { signedIn: false });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/admin/recovery");
  await expect(
    page.getByRole("heading", { name: "Let’s get you back in." }),
  ).toBeVisible();
  await page.getByLabel("Recovery code").fill("invalid-code");
  await page
    .getByLabel("New password", { exact: true })
    .fill("synthetic-new-password");
  await page.getByLabel("Confirm password").fill("synthetic-new-password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("alert")).toContainText("invalid or expired");
  await page.getByLabel("Recovery code").fill("synthetic-code");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(
    page.getByText("Password updated.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Sign in again" }).click();
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
});

test("sign-in preserves values on error, succeeds and signs out", async ({
  page,
}) => {
  const { state } = await mockAdmin(page, { signedIn: false });
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Check your email and password.",
  );
  await expect(page.getByLabel("Email address")).toHaveValue(
    "admin@example.test",
  );
  await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A view of the circle." }),
  ).toBeVisible();
  expect(state.loginFailures).toBe(1);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
});

test("organizer search keeps focus, debounces and finds names beyond the first page", async ({
  page,
}) => {
  const { state } = await mockAdmin(page, { slow: 150, pageSize: 10 });
  await page.goto("/admin/organizers");
  const search = page.getByRole("searchbox", { name: "Search" });
  await expect(
    page.getByText("10 records shown", { exact: true }),
  ).toBeVisible();
  state.requests.length = 0;
  await search.pressSequentially("Ananya", { delay: 70 });
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("Ananya");
  await expect(
    page.getByRole("cell", { name: "Ananya Beyond First Page", exact: true }),
  ).toBeVisible();
  await expect(search).toBeFocused();
  expect(
    state.requests.filter((path) =>
      path.startsWith("/api/v1/admin/organizers?"),
    ).length,
  ).toBe(1);
  await search.pressSequentially(" missing", { delay: 350 });
  await expect(search).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "Nothing to review here." }),
  ).toBeVisible();
  await search.fill("");
  await expect(
    page.getByText("10 records shown", { exact: true }),
  ).toBeVisible();
  await expect(search).toBeFocused();
});

test("review names, readable dates and list filters survive inspection and Back", async ({
  page,
}) => {
  await mockAdmin(page);
  await page.goto("/admin/reviews");
  await expect(
    page.getByRole("columnheader", { name: "Name", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Ananya Test Host", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "organizer id" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("cell", { name: "19 Dec 2026, 8:30 am UTC" }).first(),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("PENDING");
  await page.getByRole("searchbox", { name: "Search" }).fill("Ananya");
  await expect(page).toHaveURL(/search=Ananya/);
  await page
    .getByRole("link", { name: "Inspect Ananya Test Host" })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Ananya Test Host", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue(
    "Ananya",
  );
  await expect(
    page.getByRole("combobox", { name: "Status", exact: true }),
  ).toHaveValue("PENDING");
  await page.screenshot({
    path: ".local/screens/admin/reviews-desktop.png",
    fullPage: true,
  });
});

test("admin review confirmation requires a reason and submits once", async ({
  page,
}) => {
  const { state } = await mockAdmin(page);
  await page.goto("/admin/reviews/review-pending");
  await page.getByRole("button", { name: "Approve demo profile" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Confirm action" }),
  ).toBeDisabled();
  const reason = dialog.getByLabel("Reason · recorded in audit");
  await reason.pressSequentially("Synthetic frontend approval", { delay: 20 });
  await expect(reason).toBeFocused();
  await dialog.getByRole("button", { name: "Confirm action" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByText("Demo verification approved", { exact: true }),
  ).toBeVisible();
  expect(state.mutations).toEqual([
    {
      path: "/admin/reviews/review-pending/decision",
      body: { decision: "VERIFIED", reason: "Synthetic frontend approval" },
    },
  ]);
});

test("all admin sections render on desktop and phone, including readable booking totals", async ({
  page,
}) => {
  await mockAdmin(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, heading] of [
      ["", "A view of the circle."],
      ["organizers", "Organizers"],
      ["reviews", "Host reviews"],
      ["organizations", "Organizations"],
      ["events", "Events"],
      ["users", "Users"],
      ["bookings", "Bookings"],
      ["reports", "Event reports"],
      ["revenue", "Simulated financials."],
      ["audit", "Audit history"],
      ["jobs", "Operations"],
    ]) {
      await page.goto(`/admin/${path}`);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      if (path && path !== "revenue")
        await expect(page.locator(".admin-results-status")).toContainText(
          /records?/,
        );
      else await expect(page.locator(".metric-grid")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      if (path === "bookings")
        await expect(
          page
            .locator(
              width >= 1024 ? ".admin-desktop-table" : ".admin-mobile-list",
            )
            .getByText("₹250", { exact: true })
            .first(),
        ).toBeVisible();
    }
  }
  expect(errors).toEqual([]);
});

test("mobile review cards include names and admin menu/sign-out work", async ({
  page,
}) => {
  await mockAdmin(page);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/admin/reviews");
  await expect(
    page
      .locator(".admin-mobile-list")
      .getByText("Ananya Test Host", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".admin-desktop-table")).toBeHidden();
  await page.getByRole("link", { name: "Menu", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Admin sections" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
});

test("directory errors are retryable without losing the filter or focus", async ({
  page,
}) => {
  const { state } = await mockAdmin(page, { failDirectory: "users" });
  await page.goto("/admin/users?search=Synthetic");
  await expect(page.getByRole("alert")).toContainText("Please retry shortly.");
  state.failed = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("cell", { name: "Synthetic participant", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue(
    "Synthetic",
  );
});

test("pagination, sort and browser Back retain the correct filters", async ({
  page,
}) => {
  await mockAdmin(page);
  await page.goto("/admin/organizers");
  await expect(
    page.getByRole("button", { name: "Previous", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/cursor=fixture%3A20/);
  await expect(
    page.getByRole("button", { name: "Previous", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Sort by").selectOption("oldest");
  await expect(
    page.getByRole("button", { name: "Previous", exact: true }),
  ).toBeDisabled();
  await expect(page).not.toHaveURL(/page=2/);
  await page.goBack();
  await expect(page).toHaveURL(/cursor=fixture%3A20/);
  await expect(page.getByLabel("Sort by")).toHaveValue("newest");
});

test("ordinary accounts cannot reach admin data or actions", async ({
  page,
}) => {
  const { state } = await mockAdmin(page, { ordinary: true });
  await page.goto("/admin/reviews");
  await expect(page.getByRole("alert")).toContainText(
    "Administrator access is required.",
  );
  expect(
    state.requests.some((path) => path.includes("/admin/reviews")),
  ).toBeFalsy();
  await expect(
    page.getByRole("button", { name: "Approve demo profile" }),
  ).toHaveCount(0);
});

test("expired session returns through sign-in to the selected admin view", async ({
  page,
}) => {
  await mockAdmin(page, { signedIn: false });
  await page.goto("/admin/reviews?status=PENDING");
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Host reviews", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Status", exact: true }),
  ).toHaveValue("PENDING");
});

test("admin account details, report resolution and moderation dialogs use the selected record", async ({
  page,
}) => {
  const { state } = await mockAdmin(page);
  await page.goto("/admin/users/user-fixture");
  await expect(
    page.getByText("participant@example.test", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Suspend access", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Reason · recorded in audit")
    .fill("Synthetic moderation check");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm action" })
    .click();
  await expect(
    page.getByRole("button", { name: "Restore access" }),
  ).toBeVisible();
  await page.goto("/admin/reports/report-fixture");
  await page.getByRole("button", { name: "Resolve report" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Reason · recorded in audit")
    .fill("Synthetic resolution");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm action" })
    .click();
  await expect(page.getByText("RESOLVED", { exact: true })).toBeVisible();
  expect(state.mutations.map((item) => item.path)).toEqual([
    "/admin/users/user-fixture/suspend",
    "/admin/reports/report-fixture/resolve",
  ]);
});

test("admin keyboard entry, 200 percent text, reduced motion and invalid date ranges", async ({
  page,
}) => {
  await mockAdmin(page, { signedIn: false });
  await page.goto("/admin/login");
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await expect(page.getByLabel("Email address")).toBeVisible();
  }
  await page.emulateMedia({ forcedColors: "none" });
  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A view of the circle." }),
  ).toBeVisible();
  await page.getByLabel("From date · UTC").fill("2026-12-20");
  await page.getByLabel("To date · UTC").fill("2026-12-19");
  await expect(page.getByRole("alert")).toContainText(
    "Choose an end date on or after the start date.",
  );
});
