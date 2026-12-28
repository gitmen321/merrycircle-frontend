import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { mockMobile } from "./fixtures";

test.beforeAll(() => mkdirSync(".local/screens/mobile", { recursive: true }));

test("guest and host screens reflow at phone, tablet and desktop widths", async ({
  page,
}) => {
  await mockMobile(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of [
      "/",
      "/discover",
      "/host",
      "/host/events/synthetic-event",
      "/host/events/synthetic-event/invitations",
      "/events/synthetic-event",
      "/events/synthetic-event/reserve",
      "/bookings",
      "/profile",
      "/install",
      "/login",
    ]) {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      await expect(
        page.getByRole("status", { name: "Loading", exact: true }),
      ).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${path} at ${width}`,
      ).toBeTruthy();
      if (path === "/discover" && [390, 1440].includes(width))
        await page.screenshot({
          path: `.local/screens/mobile/discover-${width}.png`,
          fullPage: true,
        });
      if (path === "/host" && width === 390)
        await page.screenshot({
          path: ".local/screens/mobile/host-390.png",
          fullPage: true,
        });
    }
  }
  expect(errors).toEqual([]);
});

test("host wizard steps fit phone widths without clipping fields or actions", async ({
  page,
}) => {
  await mockMobile(page);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const step of [
      "theme",
      "essentials",
      "schedule",
      "venue",
      "pricing",
      "visibility",
      "gifting",
      "review",
    ]) {
      await page.goto(`/host/events/synthetic-event/edit/${step}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Save draft and exit" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${step} at ${width}`,
      ).toBeTruthy();
    }
  }
});

test("mode changes are explicit in the app bar and survive profile and reload", async ({
  page,
}) => {
  await mockMobile(page);
  await page.goto("/discover");
  const mode = page.getByRole("group", { name: "App mode" });
  await expect(
    mode.getByRole("button", { name: "Guest", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Host", exact: true }),
  ).toHaveCount(0);
  await mode.getByRole("button", { name: "Host", exact: true }).click();
  await expect(page).toHaveURL(/\/host$/);
  await page
    .getByRole("navigation", { name: "Organizer navigation" })
    .getByRole("link", { name: "Profile", exact: true })
    .click();
  await page.reload();
  await expect(
    mode.getByRole("button", { name: "Host", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await mode.getByRole("button", { name: "Guest", exact: true }).click();
  await expect(page).toHaveURL(/\/discover$/);
});

test("refresh button retains filters and shows a themed loading message", async ({
  page,
}) => {
  const { state } = await mockMobile(page, { slow: 600 });
  await page.goto("/discover?theme=coffee&city=Kochi");
  await expect(
    page.getByRole("status", { name: "Loading", exact: true }),
  ).toContainText("Finding a seat for you");
  await expect(
    page.getByRole("heading", { name: "A coffee and a little conversation" }),
  ).toBeVisible();
  const before = state.searches;
  await page.getByRole("button", { name: "Refresh gatherings" }).click();
  await expect(
    page.getByRole("status", { name: "Loading", exact: true }),
  ).toContainText("Refreshing your circle");
  await expect(
    page.getByRole("button", { name: "Refresh gatherings" }),
  ).toBeEnabled();
  expect(state.searches).toBe(before + 1);
  await expect(page).toHaveURL(/theme=coffee&city=Kochi/);
});

test("downward pull refreshes once while short, horizontal and multi-touch gestures do not", async ({
  page,
}) => {
  const { state } = await mockMobile(page);
  await page.goto("/discover");
  await expect(
    page.getByRole("button", { name: "Refresh gatherings" }),
  ).toBeEnabled();
  const before = state.searches;
  async function gesture(x: number, y: number, count = 1) {
    await page.locator(".welcome-greeting").evaluate(
      (element, args) => {
        const touch = (clientX: number, clientY: number, identifier: number) =>
          new Touch({ identifier, target: element, clientX, clientY });
        element.dispatchEvent(
          new TouchEvent("touchstart", {
            bubbles: true,
            touches: [touch(80, 180, 1)],
          }),
        );
        const touches = [touch(args.x, args.y, 1)];
        if (args.count > 1) touches.push(touch(160, 200, 2));
        element.dispatchEvent(
          new TouchEvent("touchmove", {
            bubbles: true,
            cancelable: true,
            touches,
          }),
        );
        element.dispatchEvent(
          new TouchEvent("touchend", { bubbles: true, touches: [] }),
        );
      },
      { x, y, count },
    );
  }
  await gesture(80, 220);
  await gesture(260, 230);
  await gesture(80, 380, 2);
  expect(state.searches).toBe(before);
  await gesture(80, 380);
  await expect.poll(() => state.searches).toBe(before + 1);
});

test("discovery failure offers a retry and install explains iOS and Android", async ({
  page,
}) => {
  const { state } = await mockMobile(page, { fail: true });
  await page.goto("/discover");
  await expect(page.getByRole("alert")).toContainText(
    "Please try again shortly.",
  );
  state.fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "A coffee and a little conversation" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Install", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "On iPhone or iPad" }),
  ).toBeVisible();
  await expect(
    page.getByText("Add to Home Screen", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "On Android" })).toBeVisible();
});

test("browser install prompt runs only after the user presses Install", async ({
  page,
}) => {
  await mockMobile(page);
  await page.goto("/install");
  await page.evaluate(() => {
    const prompt = Object.assign(
      new Event("beforeinstallprompt", { cancelable: true }),
      {
        prompt: async () => {
          document.documentElement.dataset.installRequested = "true";
        },
        userChoice: Promise.resolve({ outcome: "accepted" }),
      },
    );
    window.dispatchEvent(prompt);
  });
  await expect(
    page.getByRole("button", { name: "Install MerryCircle" }),
  ).toBeVisible();
  expect(
    await page.locator("html").getAttribute("data-install-requested"),
  ).toBeNull();
  await page.getByRole("button", { name: "Install MerryCircle" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-install-requested",
    "true",
  );
  await expect(
    page.getByText("Installation requested.", { exact: false }),
  ).toBeVisible();
});

test("invitation expiry gives deadline guidance and a valid request creates a private link", async ({
  page,
}) => {
  const { state } = await mockMobile(page);
  await page.goto("/host/events/synthetic-event/invitations");
  await expect(
    page.getByText("Booking closes:", { exact: true }),
  ).toBeVisible();
  const expiry = page.getByLabel("Invitation expires", { exact: false });
  await expiry.fill("2020-01-01T12:00");
  await page
    .getByRole("button", { name: "Create single-use invitation" })
    .click();
  await expect(page.getByRole("alert")).toContainText("in the future");
  expect(state.invitations).toHaveLength(0);
  await expiry.fill("");
  await page
    .getByRole("button", { name: "Create single-use invitation" })
    .click();
  await expect(page.getByLabel("New invitation link")).toHaveValue(
    /#token=synthetic-private-invite$/,
  );
  expect(state.invitations[0].body).toEqual({ expires_at: null });
  expect(state.invitations[0].key).toBeTruthy();
  await expect(page).not.toHaveURL(/synthetic-private-invite/);
});

test("closed bookings disable invitation creation with a clear explanation", async ({
  page,
}) => {
  await mockMobile(page, { closed: true });
  await page.goto("/host/events/synthetic-event/invitations");
  await expect(
    page.getByText("Booking has closed.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create single-use invitation" }),
  ).toBeDisabled();
});

test("mobile inputs avoid iOS auto zoom while accessibility zoom and reduced motion remain available", async ({
  page,
}) => {
  const { state } = await mockMobile(page, { signedIn: false });
  await page.goto("/login");
  await expect(page.getByLabel("Authenticator code")).toHaveCount(0);
  expect(
    await page
      .getByLabel("Email address")
      .evaluate((input) => parseFloat(getComputedStyle(input).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  const viewport = await page
    .locator('meta[name="viewport"]')
    .getAttribute("content");
  expect(viewport).not.toMatch(/user-scalable=no|maximum-scale=1/);
  await page.getByLabel("Email address").fill("guest@example.test");
  await page.getByLabel("Password", { exact: true }).fill("synthetic-user-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/discover$/);
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  state.signedIn = true;
  await page.goto("/discover");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await expect(
    page.getByRole("button", { name: "Guest", exact: true }),
  ).toBeVisible();
});
