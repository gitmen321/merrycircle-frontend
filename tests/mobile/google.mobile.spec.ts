import { test, expect, type Page } from "@playwright/test";
import { mockMobile } from "./fixtures";

async function googleFixture(
  page: Page,
  options: {
    signedIn?: boolean;
    conflict?: boolean;
    disabled?: boolean;
    scriptFailure?: boolean;
    newAccount?: boolean;
  } = {},
) {
  const { state } = await mockMobile(page, {
    signedIn: options.signedIn ?? false,
  });
  let linked = false,
    scriptRequests = 0,
    challenges = 0;
  const submissions: Array<{ path: string; body: Record<string, unknown> }> =
    [];
  const nonce = "synthetic-server-bound-nonce-for-google-signin";
  const session = () => ({
    user: state.signedIn
      ? {
          id: "synthetic-user",
          display_name: "Synthetic Google Guest",
          email: "guest@example.test",
          email_verified: linked,
          is_admin: false,
          suspended: false,
        }
      : null,
    csrf_token: "synthetic-google-csrf",
    pending_invitation: false,
  });
  await page.route("https://accounts.google.com/gsi/client", async (route) => {
    scriptRequests++;
    if (options.scriptFailure) return route.abort();
    return route.fulfill({
      contentType: "application/javascript",
      body: `window.google={accounts:{id:{initialize:function(options){window.__googleOptions=options},renderButton:function(parent){var button=document.createElement('button');button.type='button';button.textContent='Continue with Google';button.onclick=function(){window.__googleOptions.callback({credential:'synthetic-google-proof'})};parent.appendChild(button)}}}};`,
    });
  });
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
    const json = (value: unknown, status = 200) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(value),
        status,
      });
    if (path === "/auth/session") return json(session());
    if (path === "/auth/google/config")
      return json({
        enabled: !options.disabled,
        client_id: options.disabled
          ? null
          : "synthetic.apps.googleusercontent.com",
      });
    if (path === "/auth/google/challenge") {
      challenges++;
      return json({
        nonce,
        expires_at: new Date(Date.now() + 300000).toISOString(),
        expires_in_seconds: 300,
      });
    }
    if (path === "/auth/google/status")
      return json({ linked, has_password: true });
    if (path === "/auth/google/login" || path === "/auth/google/link") {
      submissions.push({ path, body: route.request().postDataJSON() });
      if (options.newAccount && !route.request().postDataJSON().adult_attested)
        return json(
          {
            error: {
              code: "GOOGLE_SIGNUP_REQUIRED",
              message: "Confirm you are 18 or older.",
            },
          },
          409,
        );
      if (options.conflict)
        return json(
          {
            error: {
              code: "GOOGLE_LINK_REQUIRED",
              message:
                "Sign in with your password, then connect Google from your profile.",
            },
          },
          409,
        );
      state.signedIn = true;
      linked = true;
      return json(session());
    }
    return route.fallback();
  });
  return {
    submissions,
    nonce,
    scriptRequests: () => scriptRequests,
    challenges: () => challenges,
  };
}

test("first Google login completes age confirmation on the same page without a second popup", async ({
  page,
}) => {
  const fixture = await googleFixture(page, { newAccount: true });
  await page.goto("/login?next=%2Fprofile");
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "One last step" }),
  ).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  const finish = page.getByRole("button", {
    name: "Create account and continue",
  });
  await expect(finish).toBeDisabled();
  expect(fixture.submissions).toHaveLength(1);
  await page
    .getByRole("checkbox", { name: "I confirm I am 18 or older." })
    .check();
  await finish.dblclick();
  await expect(page).toHaveURL(/\/profile$/);
  expect(fixture.submissions).toHaveLength(2);
  expect(fixture.submissions[1].body).toMatchObject({
    credential: fixture.submissions[0].body.credential,
    adult_attested: true,
  });
  expect(fixture.challenges()).toBe(1);
  expect(
    await page.evaluate(
      () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage),
    ),
  ).not.toContain("synthetic-google-proof");
});

test("unfinished Google signup expires and requires a fresh Google challenge", async ({
  page,
}) => {
  await page.clock.install();
  const fixture = await googleFixture(page, { newAccount: true });
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "One last step" }),
  ).toBeVisible();
  await page.clock.runFor(300_001);
  await expect(
    page.getByRole("heading", { name: "One last step" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Refresh Google sign-in" }).click();
  await expect(
    page.getByRole("button", { name: "Continue with Google", exact: true }),
  ).toBeVisible();
  expect(fixture.challenges()).toBe(2);
  expect(fixture.submissions).toHaveLength(1);
});

test("Google signup preserves adult attestation and uses the server nonce", async ({
  page,
}) => {
  const fixture = await googleFixture(page);
  await page.goto("/signup");
  await expect(
    page.getByText("Confirm you are 18 or older to continue with Google."),
  ).toBeVisible();
  expect(fixture.scriptRequests()).toBe(0);
  await page.getByRole("checkbox").check();
  await expect
    .poll(() =>
      page.evaluate(() => Reflect.get(window, "__googleOptions")?.nonce),
    )
    .toBe(fixture.nonce);
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click();
  await expect(page).toHaveURL(/\/discover$/);
  expect(fixture.submissions).toHaveLength(1);
  expect(fixture.submissions[0].body.adult_attested).toBe(true);
  expect(fixture.submissions[0].body).not.toHaveProperty("email");
  expect(fixture.submissions[0].body).not.toHaveProperty("is_admin");
  expect(
    await page.evaluate(
      () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage),
    ),
  ).not.toContain("synthetic-google-proof");
});

test("Google login follows a safe deep link and keeps matching-email accounts separate", async ({
  page,
}) => {
  await googleFixture(page, { conflict: true });
  await page.goto("/login?next=%2Fprofile");
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Sign in with your password",
  );
  await expect(
    page.getByRole("link", {
      name: "Sign in with your password, then connect Google in your profile",
    }),
  ).toHaveAttribute("href", "/login?next=%2Fprofile");
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
});

test("profile connects Google only with password confirmation", async ({
  page,
}) => {
  const fixture = await googleFixture(page, { signedIn: true });
  await page.goto("/profile");
  await expect(
    page.getByLabel("Current password to connect Google"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with Google", exact: true }),
  ).toHaveCount(0);
  await page
    .getByLabel("Current password to connect Google")
    .fill("synthetic-current-password");
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click();
  await expect(
    page.getByText("Google is connected.", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("Email verified", { exact: true })).toBeVisible();
  expect(fixture.submissions[0].path).toBe("/auth/google/link");
  expect(fixture.submissions[0].body.password).toBe(
    "synthetic-current-password",
  );
});

test("unconfigured Google does not load third-party scripts or block passwords", async ({
  page,
}) => {
  const fixture = await googleFixture(page, { disabled: true });
  await page.goto("/login");
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with Google", exact: true }),
  ).toHaveCount(0);
  expect(fixture.scriptRequests()).toBe(0);
});

test("Google script failure is retryable and normal sign-in stays available", async ({
  page,
}) => {
  await googleFixture(page, { scriptFailure: true });
  await page.goto("/login");
  await expect(page.getByRole("alert")).toContainText("Google could not load");
  await expect(
    page.getByRole("button", { name: "Refresh Google sign-in" }),
  ).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
});
