import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const fixtures = JSON.parse(
  readFileSync("../server/.local/demo-pilot.json", "utf8"),
) as { accounts: Record<string, { email: string; password: string }> };
const origin = "http://127.0.0.1:5173";
async function login(page: Page, account: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email address").fill(fixtures.accounts[account].email);
  await page
    .getByLabel("Password", { exact: true })
    .fill(fixtures.accounts[account].password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /There’s a seat/ }),
  ).toBeVisible();
}
const local = (milliseconds: number) =>
  new Date(milliseconds + 330 * 60_000).toISOString().slice(0, 16);

test("publish, enroll, immutable draw, private reveal, check-in and cancellation", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await login(page, "host1");
  await page.goto("/host/events/new");
  await page.getByRole("button", { name: "Coffee", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Event title")
    .fill(`A browser-tested circle ${Date.now()}`);
  await page
    .getByLabel("The story")
    .fill("A welcoming gathering created by the automated prototype test.");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const now = Date.now(),
    start = now + 3 * 86400_000;
  await page.getByLabel("Start", { exact: true }).fill(local(start));
  await page
    .getByLabel("End", { exact: true })
    .fill(local(start + 2 * 3600_000));
  await page
    .getByLabel("Bookings close", { exact: true })
    .fill(local(start - 3600_000));
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Venue name", { exact: true })
    .fill("Fictional test cafe");
  await page.getByLabel("City", { exact: true }).fill("Kochi");
  await page.getByLabel(/^General area/).fill("Test area");
  await page.getByLabel(/^Exact address/).fill("A fictional test address");
  await page
    .getByLabel(/^Your first ten minutes/)
    .fill("Your host welcomes you and introduces a shared activity.");
  await page.getByLabel("Who greets guests?").fill("The test host");
  await page.getByLabel("I have permission to host here.").check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Maximum guests").fill("3");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Enable an optional gift exchange").check();
  await page.getByLabel("Guests join by").fill(local(now + 3600_000));
  await page.getByLabel("Host can draw after").fill(local(now + 3600_000));
  await page
    .getByLabel("Gift instructions")
    .fill("Bring a wrapped gift within the budget.");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Publish gathering", exact: true })
    .click();
  await expect(page.getByText("PUBLISHED", { exact: true })).toBeVisible();
  const eventId = page.url().split("/host/events/")[1].split("/")[0];
  const hostCookies = await page.context().cookies();
  let giverCookies = hostCookies;
  for (const account of ["guest20", "guest21"]) {
    await login(page, account);
    await page.goto(`/events/${eventId}/reserve`);
    await page.getByRole("button", { name: "Confirm my seat" }).click();
    await expect(page.getByText("One confirmed seat")).toBeVisible();
    await page
      .getByRole("link", { name: /An optional little surprise/ })
      .click();
    await page.getByRole("button", { name: "Books", exact: true }).click();
    await page
      .getByLabel(/A little hint/)
      .fill("A thoughtful book makes me smile.");
    await page.getByRole("button", { name: "Count me in" }).click();
    await expect(
      page.getByRole("heading", { name: "You’re in the draw." }),
    ).toBeVisible();
    if (account === "guest20") giverCookies = await page.context().cookies();
  }
  await page.context().clearCookies();
  await page.context().addCookies(hostCookies);
  await page.goto(`/host/events/${eventId}/gifts`);
  await expect(page.getByRole("button", { name: "Review draw" })).toBeVisible();
  const session = await (await page.request.get("/api/v1/auth/session")).json();
  const event = await (
    await page.request.get(`/api/v1/events/${eventId}`)
  ).json();
  const result = await page.request.patch(`/api/v1/events/${eventId}`, {
    headers: {
      Origin: origin,
      "X-CSRF-Token": session.csrf_token,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      version: event.version,
      gift_opt_in_deadline: new Date(Date.now() - 120_000).toISOString(),
      planned_draw_time: new Date(Date.now() - 60_000).toISOString(),
    },
  });
  expect(result.status()).toBe(200);
  await page.reload();
  await page.getByRole("button", { name: "Review draw" }).click();
  await expect(page.getByText(/both can infer/)).toBeVisible();
  await page.getByRole("button", { name: "Draw names once" }).click();
  await expect(
    page.getByText("Draw complete. Assignments cannot be changed."),
  ).toBeVisible();
  await page.context().clearCookies();
  await page.context().addCookies(giverCookies);
  let recipientRequests = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.endsWith("/my-recipient"))
      recipientRequests++;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/events/${eventId}/gifts/reveal`);
  await expect(
    page.getByRole("button", { name: /Reveal my recipient/ }),
  ).toBeVisible();
  expect(recipientRequests).toBe(0);
  await page.getByRole("button", { name: /Reveal my recipient/ }).click();
  await expect(
    page.getByRole("heading", { name: "Demo guest 21" }),
  ).toBeVisible();
  expect(recipientRequests).toBe(1);
  expect(
    await page
      .locator(".recipient-card")
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await page.screenshot({
    path: ".local/screens/gift-mobile.png",
    fullPage: true,
  });
  await page.context().clearCookies();
  await page.context().addCookies(hostCookies);
  await page.goto(`/host/events/${eventId}/check-in`);
  const guest = page
    .locator(".data-row")
    .filter({ has: page.getByText("Demo guest 20", { exact: true }) });
  await guest.getByRole("button", { name: "Check in", exact: true }).click();
  await page
    .getByLabel(/Override reason/)
    .fill("Automated early check-in verification");
  await page.getByRole("button", { name: "Confirm check-in" }).click();
  await expect(guest.getByText("Checked in", { exact: true })).toBeVisible();
  await page.goto(`/host/events/${eventId}`);
  await page
    .getByRole("button", { name: "Cancel gathering", exact: true })
    .click();
  await page
    .getByLabel("Reason shown to guests")
    .fill("Automated prototype test finished.");
  await page.getByRole("button", { name: "Cancel and notify" }).click();
  await expect(page.getByText("CANCELLED", { exact: true })).toBeVisible();
});

test("keyboard entry, 200 percent text and reduced motion remain usable", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Come solo. Find your circle." }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/discover");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    await expect(
      page.getByRole("heading", { name: /There’s a seat/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
});
