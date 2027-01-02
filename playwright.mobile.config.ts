import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/mobile",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5173",
    channel: "chrome",
    viewport: { width: 390, height: 844 },
    screenshot: "only-on-failure",
    trace: "off",
  },
  projects: [
    { name: "mobile", testMatch: /(?:mobile|covers|gifts|wizard)\.spec\.ts/ },
    {
      name: "performance-production",
      testMatch: "performance.mobile.spec.ts",
      use: { baseURL: "http://127.0.0.1:5183" },
    },
    {
      name: "pwa",
      testMatch: "pwa.spec.ts",
      use: { baseURL: "http://127.0.0.1:5183" },
    },
  ],
  webServer: [
    {
      command: "npm run dev",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: !process.env.CI,
    },
    {
      command:
        "npx vite preview --config vite.config.ts --host 127.0.0.1 --port 5183 --strictPort",
      url: "http://127.0.0.1:5183",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
