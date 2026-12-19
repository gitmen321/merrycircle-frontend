import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/admin",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5174/admin/",
    channel: "chrome",
    trace: "off",
    screenshot: "only-on-failure",
    viewport: { width: 1440, height: 1000 },
  },
  webServer: {
    command: "npm run dev:admin",
    url: "http://127.0.0.1:5174/admin/",
    reuseExistingServer: !process.env.CI,
  },
});
