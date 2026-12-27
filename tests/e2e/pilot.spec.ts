import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const data = JSON.parse(
  readFileSync("../server/.local/demo-pilot.json", "utf8"),
) as {
  accounts: Record<string, { email: string; password: string }>;
  events: string[];
};

test("mobile discovery, real sign-in, simulated checkout and private pass", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Come solo. Find your circle." }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Find a gathering/ }).click();
  await expect(
    page.getByRole("heading", { name: /There’s a seat/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Coffee", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Sunday Coffee Club" }),
  ).toBeVisible();
  await page.goto(`/events/${data.events[1]}`);
  await page.getByRole("link", { name: /Save me a seat/ }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  const account = data.accounts.guest10;
  await page.getByLabel("Email address").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Review your booking." }),
  ).toBeVisible();
  // Cancel only this synthetic tester's previous booking on the seeded event.
  // Re-running the suite must not depend on an unused demo account.
  const session = await (await page.request.get("/api/v1/auth/session")).json();
  const bookings = await (
    await page.request.get("/api/v1/me/bookings?page_size=100")
  ).json();
  for (const booking of bookings.items) {
    if (
      booking.event_id === data.events[1] &&
      ["HELD", "CONFIRMED"].includes(booking.state)
    ) {
      const cancelled = await page.request.post(
        `/api/v1/bookings/${booking.id}/cancel`,
        {
          headers: {
            Origin: "http://127.0.0.1:5173",
            "X-CSRF-Token": session.csrf_token,
            "Idempotency-Key": crypto.randomUUID(),
          },
        },
      );
      expect(cancelled.status()).toBe(200);
    }
  }
  await page.getByRole("button", { name: /Continue to demo checkout/ }).click();
  await expect(
    page.getByRole("heading", { name: "Demo checkout." }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Simulate payment/ }).click();
  await expect(page.getByRole("heading", { name: /One seat./ })).toBeVisible();
  await expect(page.getByText("One confirmed seat")).toBeVisible();
  await expect(page.getByText(/MC [A-F0-9]+/)).toBeVisible();
  mkdirSync(".local/screens", { recursive: true });
  await page.screenshot({
    path: ".local/screens/pass-mobile.png",
    fullPage: true,
  });
});

test("host theme selection survives draft save and reload", async ({
  page,
}) => {
  await page.goto("/login");
  const account = data.accounts.host1;
  await page.getByLabel("Email address").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /There’s a seat/ }),
  ).toBeVisible();
  const draftTitle = `Theme persistence ${Date.now()}`;
  await page.goto("/host/events/new");
  await page.getByRole("button", { name: "Coffee" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "The essentials." }),
  ).toBeVisible();
  await page.getByLabel("Event title").fill(draftTitle);
  await page.getByRole("button", { name: "Save draft and exit" }).click();
  await expect(page.getByRole("heading", { name: draftTitle })).toBeVisible();
  await page.getByRole("heading", { name: draftTitle }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Coffee" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByLabel("Event title")).toHaveValue(draftTitle);
});

test("separate admin application reads actual metrics", async ({ page }) => {
  test.skip(
    !process.env.MERRYCIRCLE_TEST_ADMIN_OTP,
    "Operator-enrolled admin and a fresh OTP are required; demo seeding no longer creates administrators.",
  );
  await page.goto("http://127.0.0.1:5174/login");
  const account = data.accounts.admin;
  await page.getByLabel("Email address").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page
    .getByLabel("Authenticator code")
    .fill(process.env.MERRYCIRCLE_TEST_ADMIN_OTP!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A view of the circle." }),
  ).toBeVisible();
  await expect(
    page.getByText("Registered users", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Host reviews", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Host reviews", exact: true }),
  ).toBeVisible();
});

test("responsive reference views have no horizontal clipping", async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/discover");
    await expect(
      page.getByRole("heading", { name: /There’s a seat/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.screenshot({
    path: ".local/screens/welcome-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/discover");
  await page.screenshot({
    path: ".local/screens/discovery-mobile.png",
    fullPage: true,
  });
});
