import { expect, type Page } from "@playwright/test";

// These optional real-backend product journeys use synthetic password accounts
// through the retained API to establish test sessions. Google UI/nonce/signup
// behavior is covered separately in tests/mobile/google.mobile.spec.ts.
export async function userSession(
  page: Page,
  account: { email: string; password: string },
  next = "/discover",
) {
  const origin = "http://127.0.0.1:5173";
  const session = await page.request.get(`${origin}/api/v1/auth/session`);
  expect(session.ok()).toBeTruthy();
  const response = await page.request.post(`${origin}/api/v1/auth/login`, {
    headers: {
      Origin: origin,
      "X-CSRF-Token": (await session.json()).csrf_token,
    },
    data: account,
  });
  expect(response.status()).toBe(200);
  await page.goto(next);
}
